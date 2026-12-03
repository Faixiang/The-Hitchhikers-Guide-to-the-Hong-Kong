# MG Aide「探索度 / 打卡」机制拆解

> 目标产物：`com.sennagi.mgaide` v8.6.001（`MG_Aide_8.6.001.apk`，SHA256 `D9B1F365…012E7F`）
> 分析方式：静态分析，APK 从未执行
> 工具：REA `inspect_android_package` / `search_android_classes` / `inspect_android_class` / `inspect_android_method`（jadx-headless-mcp 0.7.1）· apktool 3.0.3
> 覆盖度：**打卡数据模型与合并逻辑为 complete（已反编译验证）；探索度计算口径为 inferred（未定位到独立计算类）**

---

## 0. 结论先行

MG Aide 的「探索度」不是独立算法模块，而是**一个布尔标记的计数比例**：

```
探索度 = 已 checkedIn 的店铺数 / 该范围内的店铺总数
```

关键实现特征：

1. 打卡状态存在**店铺维度**，不是地点维度：`XiamenMarkedStore(shopId, checkedIn, favorite, updatedAt)`
2. 打卡记录与店铺内容是**两套数据**，靠 `shopId` 以及「名称/名称+地址」索引对齐
3. 删除用**墓碑（tombstone）** 而不是物理删除：`XiamenMarkDelete(key, deletedAt)`
4. 多端同步冲突解决是 **last-writer-wins（比较 `updatedAt` 与 `deletedAt`）**
5. 店铺内容（含坐标）**完全由服务端 JSON 下发**，含 `navLinks.amap` / `navLinks.baidu` 现成导航 URL —— 因此坐标数据不可复用

---

## 1. 打卡数据模型

### 1.1 `com.sennagiapp.mgaide.data.model.XiamenMarkedStore`

| 字段 | 类型 | 含义 |
|---|---|---|
| `shopId` | `String` | 店铺唯一 ID（打卡主键） |
| `checkedIn` | `boolean` | **是否已打卡** ← 探索度的分子来源 |
| `favorite` | `boolean` | 是否收藏（与打卡正交的第二个标记） |
| `updatedAt` | `long` | 最后修改时间，用于冲突合并 |

> 证据：`inspect_android_class` → `fields`。**注意：没有坐标、没有时间戳意义上的「首次打卡时间」**，只有一个 `updatedAt`。

### 1.2 `com.sennagiapp.mgaide.data.model.XiamenMarkDelete`

| 字段 | 类型 | 含义 |
|---|---|---|
| `key` | `String` | 被删除记录的键 |
| `deletedAt` | `long` | 删除发生时间（墓碑时间） |

### 1.3 `com.sennagiapp.mgaide.data.model.XiamenMarksStore`（存储 + 合并）

方法清单（`inspect_android_class`）：

```
load(Context): List<XiamenMarkedStore>
applyDeletes(List<XiamenMarkedStore>, List<XiamenMarkDelete>): List<XiamenMarkedStore>
clearDelete(Context, String, long): void
deletesUpdatedAtOrZero(Context): long
c(LegacyXiamenMarkedStore): XiamenMarkedStore   // 旧格式迁移
a/b(XiamenMarkDelete): boolean                  // 墓碑匹配
d(XiamenMarkedStore): String                    // 键提取
```

### 1.4 `com.sennagiapp.mgaide.viewmodel.MvCachedXiamenStoreIdIndex`

| 字段 | 类型 | 用途 |
|---|---|---|
| `byNameKey` | `Map<String,String>` | 名称 → shopId |
| `byNameAddressKey` | `Map<String,String>` | 名称+地址 → shopId |

**设计意图**：服务端下发的店铺数据每次可能换 `shopId`，但「名称」「名称+地址」相对稳定，因此打卡记录靠这两张索引重新对齐到新的店铺对象上。

---

## 2. 冲突合并逻辑（已反编译验证）

`XiamenMarksStore.applyDeletes` 反编译原文（节选）：

```java
public final List<XiamenMarkedStore> applyDeletes(
        List<XiamenMarkedStore> list, List<XiamenMarkDelete> deletes) {
    if (list.isEmpty() || deletes.isEmpty()) {
        return list;                       // 无删除墓碑 → 原样返回
    }
    LinkedHashMap linkedHashMap = new LinkedHashMap(...);
    for (XiamenMarkDelete d : deletes) {
        linkedHashMap.put(d.getKey(), d.getDeletedAt());   // key -> deletedAt
    }
    ArrayList arrayList = new ArrayList();
    for (XiamenMarkedStore m : list) {
        Long deletedAt = (Long) linkedHashMap.get(m.getShopId());
        if (deletedAt != null) {
            if (m.getUpdatedAt() > deletedAt.longValue()) {
                // 本地记录比墓碑更新 → 保留（本次反编译体被优化为隐式分支）
            }
        }
        arrayList.add(obj);
    }
    return arrayList;
}
```

**语义**：墓碑时间与本地记录时间比较，`updatedAt > deletedAt` 的本地记录**存活**（说明删除之后又被重新打卡），否则应被剔除。这是一个标准的「墓碑 + 时间戳」双向同步方案。

**对我们的启示**：MVP 单机无同步，**不需要**墓碑机制；但 `lastSeenAt`（重复到访时间）必须保留，否则 v1.1 加多端同步时要重构数据表。

---

## 3. 店铺内容模型（`DishItem`，服务端 JSON）

| 字段 | 类型 |
|---|---|
| `shopId` | `String` |
| `name` | `String` |
| `category` | `String` |
| `kind` | `String` |
| `address` | `String` |
| `businessHours` | `String` |
| `intro` | `String` |
| `imageUrl` / `images` | `String` / `List<String>` |
| `starRating` | `Integer` |
| `phones` | `List<String>` |
| `prices` | `List<PriceItem>`（`name` + `price`） |
| `reviews` | `List<String>` |
| `navLinks` | `List<NavLink>` |
| `nearbyShops` | `List<DishItem>`（**递归**） |

`NavLink`：`amap: String` + `baidu: String` —— **服务端直接下发高德/百度导航 URL**，说明坐标与导航链接都是运营侧维护的，客户端不做坐标转换。

### 3.1 关键差异（不可照搬之处）

| 维度 | MG Aide | 香港萬遊指南 |
|---|---|---|
| 内容来源 | 私有服务端 JSON（`api-mgaide.mgtown.cn`） | 自建 `assets/poi/hk_vN.json` |
| 坐标 | 隐含在 `navLinks` 里 | 显式 `lat`/`lng`（WGS84） |
| 打卡主键 | `shopId`（会变，靠名称索引兜底） | 稳定 `id`（我们自己定义） |
| 打卡记录 | `checkedIn` 布尔 + `updatedAt` | `firstAt` + `lastSeenAt` + `method` |
| 删除 | 墓碑同步 | 单机，`enabled=false` 软下线 |
| 导航 | 服务端给现成 URL | 客户端用 `core:geo` 生成 intent |

---

## 4. 探索度口径（inferred）

**已验证**：打卡状态是 `checkedIn: boolean`，按店铺存储。

**推断**（未定位到独立计算类，`search_android_classes("Explore")` 与 `("Progress")` 均无命中自有类，说明计算内联在 UI composable 中）：

- 分子 = `marks.count { it.checkedIn }`
- 分母 = 当前页面拉取到的店铺总数（服务端返回，客户端不持有全量）
- 「按区域查看」＝ 按 `DishItem.category` / `kind` 分组后各自求比例

**与我们设计的差异**：我们的分母是**编译期固定的清单**（`datasetVersion` 可追溯），因此探索度是**稳定、可跨版本比较**的；它的分母随服务端下发变化，历史进度会出现「莫名下降」。这是我们要刻意避免的缺陷。

---

## 5. 地图与交互

来自 dex 中文字符串表（`Select-String -Encoding utf8`）：

```
打卡 · 暂无打卡 · 打开坐标点 · 按区域查看 · 探索 · 探索度 · 厦门探索度
圣地巡游 · 在地图查看 · 在导航上查看 · 选择地图 · 地图下载
跳转到高德进行地点搜索 · 跳转到百度进行地点搜索
附近店铺 · 暂无附近店铺 · 暂无营业时间
清除厦门页 JSON 缓存，返回页面后会重新拉取最新内容。
```

**交互链路**：地图/列表 → 店铺详情（营业时间/价格/点评/图集）→ 「打开坐标点」或「在导航上查看」→ 唤起高德/百度。

**缓存策略**：整页 JSON 缓存，提供「清除厦门页 JSON 缓存」入口。

---

## 6. 我们刻意不照搬的点

| # | 它的做法 | 我们的做法 | 理由 |
|---|---|---|---|
| 1 | 探索度分母随服务端变化 | 分母 = 本地固定清单 + `datasetVersion` | 进度必须可跨版本比较 |
| 2 | 打卡只有布尔值 | `firstAt` / `lastSeenAt` / `method` | 为 v1.1「多日到访」深度指标留数据 |
| 3 | 无坐标，靠 `navLinks` | 显式 WGS84 坐标 | 不依赖任何厂商 URL |
| 4 | 打卡靠 `shopId`，会漂移 | 自定稳定 `id` | 避免名称索引兜底的脆弱性 |
| 5 | 墓碑式删除同步 | 单机 `enabled` 软下线 | MVP 无同步，复杂度不值得 |
| 6 | 店铺内容含价格/点评/营业时间 | 一句话描述 | 内容成本与合规风险 |
| 7 | 私有接口拉数据 | 自建 JSON + Overpass 候选 | 合规底线 |

---

## 7. 证据索引

| 结论 | 证据来源 |
|---|---|
| 包名/版本/SDK | `inspect_android_package` → `com.sennagi.mgaide` / `8.6.001` / min 30 · target 37 |
| 打卡字段 | `inspect_android_class(XiamenMarkedStore)` → `fields` |
| 墓碑字段 | `inspect_android_class(XiamenMarkDelete)` → `fields` |
| 合并逻辑 | `inspect_android_method(XiamenMarksStore.applyDeletes)` → `source.text`（`body_status: available`） |
| 店铺字段 | `inspect_android_class(DishItem)` / `NavLink` / `PriceItem` → `fields` |
| 名称索引 | `inspect_android_class(MvCachedXiamenStoreIdIndex)` → `fields` |
| 中文文案 | `Select-String -Path decompiled\classes.dex -Pattern "探索度" -Encoding utf8` |
| 路由清单 | dex 字符串表 `com.sennagiapp.mgaide.nav.Route.*`（65 条） |

**限制**：静态分析不能证明运行时行为；探索度公式未取得源码级证据，标为 inferred；APK 未执行。
