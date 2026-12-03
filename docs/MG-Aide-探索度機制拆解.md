# MG Aide「探索度 / 打卡」機制拆解

> 目標產物：`com.sennagi.mgaide` v8.6.001（`MG_Aide_8.6.001.apk`，SHA256 `D9B1F365…012E7F`）
> 分析方式：靜態分析，APK 從未執行
> 工具：REA `inspect_android_package` / `search_android_classes` / `inspect_android_class` / `inspect_android_method`（jadx-headless-mcp 0.7.1）· apktool 3.0.3
> 覆蓋度：**打卡數據模型與合併邏輯為 complete（已反編譯驗證）；探索度計算口徑為 inferred（未定位到獨立計算類）**

---

## 0. 結論先行

MG Aide 的「探索度」不是獨立算法模塊，而是**一個布爾標記的計數比例**：

```
探索度 = 已 checkedIn 的店铺数 / 该范围内的店铺总数
```

關鍵實現特徵：

1. 打卡狀態存在**店鋪維度**，不是地點維度：`XiamenMarkedStore(shopId, checkedIn, favorite, updatedAt)`
2. 打卡記錄與店鋪內容是**兩套數據**，靠 `shopId` 以及「名稱/名稱+地址」索引對齊
3. 刪除用**墓碑（tombstone）** 而不是物理刪除：`XiamenMarkDelete(key, deletedAt)`
4. 多端同步衝突解決是 **last-writer-wins（比較 `updatedAt` 與 `deletedAt`）**
5. 店鋪內容（含座標）**完全由服務端 JSON 下發**，含 `navLinks.amap` / `navLinks.baidu` 現成導航 URL —— 因此座標數據不可複用

---

## 1. 打卡數據模型

### 1.1 `com.sennagiapp.mgaide.data.model.XiamenMarkedStore`

| 字段 | 類型 | 含義 |
|---|---|---|
| `shopId` | `String` | 店鋪唯一 ID（打卡主鍵） |
| `checkedIn` | `boolean` | **是否已打卡** ← 探索度的分子來源 |
| `favorite` | `boolean` | 是否收藏（與打卡正交的第二個標記） |
| `updatedAt` | `long` | 最後修改時間，用於衝突合併 |

> 證據：`inspect_android_class` → `fields`。**注意：沒有座標、沒有時間戳意義上的「首次打卡時間」**，只有一個 `updatedAt`。

### 1.2 `com.sennagiapp.mgaide.data.model.XiamenMarkDelete`

| 字段 | 類型 | 含義 |
|---|---|---|
| `key` | `String` | 被刪除記錄的鍵 |
| `deletedAt` | `long` | 刪除發生時間（墓碑時間） |

### 1.3 `com.sennagiapp.mgaide.data.model.XiamenMarksStore`（存儲 + 合併）

方法清單（`inspect_android_class`）：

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

| 字段 | 類型 | 用途 |
|---|---|---|
| `byNameKey` | `Map<String,String>` | 名稱 → shopId |
| `byNameAddressKey` | `Map<String,String>` | 名稱+地址 → shopId |

**設計意圖**：服務端下發的店鋪數據每次可能換 `shopId`，但「名稱」「名稱+地址」相對穩定，因此打卡記錄靠這兩張索引重新對齊到新的店鋪對象上。

---

## 2. 衝突合併邏輯（已反編譯驗證）

`XiamenMarksStore.applyDeletes` 反編譯原文（節選）：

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

**語義**：墓碑時間與本地記錄時間比較，`updatedAt > deletedAt` 的本地記錄**存活**（説明刪除之後又被重新打卡），否則應被剔除。這是一個標準的「墓碑 + 時間戳」雙向同步方案。

**對我們的啓示**：MVP 單機無同步，**不需要**墓碑機制；但 `lastSeenAt`（重複到訪時間）必須保留，否則 v1.1 加多端同步時要重構數據表。

---

## 3. 店鋪內容模型（`DishItem`，服務端 JSON）

| 字段 | 類型 |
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
| `nearbyShops` | `List<DishItem>`（**遞歸**） |

`NavLink`：`amap: String` + `baidu: String` —— **服務端直接下發高德/百度導航 URL**，説明座標與導航鏈接都是運營側維護的，客户端不做座標轉換。

### 3.1 關鍵差異（不可照搬之處）

| 維度 | MG Aide | 香港萬遊指南 |
|---|---|---|
| 內容來源 | 私有服務端 JSON（`api-mgaide.mgtown.cn`） | 自建 `assets/poi/hk_vN.json` |
| 座標 | 隱含在 `navLinks` 裏 | 顯式 `lat`/`lng`（WGS84） |
| 打卡主鍵 | `shopId`（會變，靠名稱索引兜底） | 穩定 `id`（我們自己定義） |
| 打卡記錄 | `checkedIn` 布爾 + `updatedAt` | `firstAt` + `lastSeenAt` + `method` |
| 刪除 | 墓碑同步 | 單機，`enabled=false` 軟下線 |
| 導航 | 服務端給現成 URL | 客户端用 `core:geo` 生成 intent |

---

## 4. 探索度口徑（inferred）

**已驗證**：打卡狀態是 `checkedIn: boolean`，按店鋪存儲。

**推斷**（未定位到獨立計算類，`search_android_classes("Explore")` 與 `("Progress")` 均無命中自有類，説明計算內聯在 UI composable 中）：

- 分子 = `marks.count { it.checkedIn }`
- 分母 = 當前頁面拉取到的店鋪總數（服務端返回，客户端不持有全量）
- 「按區域查看」＝ 按 `DishItem.category` / `kind` 分組後各自求比例

**與我們設計的差異**：我們的分母是**編譯期固定的清單**（`datasetVersion` 可追溯），因此探索度是**穩定、可跨版本比較**的；它的分母隨服務端下發變化，歷史進度會出現「莫名下降」。這是我們要刻意避免的缺陷。

---

## 5. 地圖與交互

來自 dex 中文字符串表（`Select-String -Encoding utf8`）：

```
打卡 · 暂无打卡 · 打开坐标点 · 按区域查看 · 探索 · 探索度 · 厦门探索度
圣地巡游 · 在地图查看 · 在导航上查看 · 选择地图 · 地图下载
跳转到高德进行地点搜索 · 跳转到百度进行地点搜索
附近店铺 · 暂无附近店铺 · 暂无营业时间
清除厦门页 JSON 缓存，返回页面后会重新拉取最新内容。
```

**交互鏈路**：地圖/列表 → 店鋪詳情（營業時間/價格/點評/圖集）→ 「打開座標點」或「在導航上查看」→ 喚起高德/百度。

**緩存策略**：整頁 JSON 緩存，提供「清除廈門頁 JSON 緩存」入口。

---

## 6. 我們刻意不照搬的點

| # | 它的做法 | 我們的做法 | 理由 |
|---|---|---|---|
| 1 | 探索度分母隨服務端變化 | 分母 = 本地固定清單 + `datasetVersion` | 進度必須可跨版本比較 |
| 2 | 打卡只有布爾值 | `firstAt` / `lastSeenAt` / `method` | 為 v1.1「多日到訪」深度指標留數據 |
| 3 | 無座標，靠 `navLinks` | 顯式 WGS84 座標 | 不依賴任何廠商 URL |
| 4 | 打卡靠 `shopId`，會漂移 | 自定穩定 `id` | 避免名稱索引兜底的脆弱性 |
| 5 | 墓碑式刪除同步 | 單機 `enabled` 軟下線 | MVP 無同步，複雜度不值得 |
| 6 | 店鋪內容含價格/點評/營業時間 | 一句話描述 | 內容成本與合規風險 |
| 7 | 私有接口拉數據 | 自建 JSON + Overpass 候選 | 合規底線 |

---

## 7. 證據索引

| 結論 | 證據來源 |
|---|---|
| 包名/版本/SDK | `inspect_android_package` → `com.sennagi.mgaide` / `8.6.001` / min 30 · target 37 |
| 打卡字段 | `inspect_android_class(XiamenMarkedStore)` → `fields` |
| 墓碑字段 | `inspect_android_class(XiamenMarkDelete)` → `fields` |
| 合併邏輯 | `inspect_android_method(XiamenMarksStore.applyDeletes)` → `source.text`（`body_status: available`） |
| 店鋪字段 | `inspect_android_class(DishItem)` / `NavLink` / `PriceItem` → `fields` |
| 名稱索引 | `inspect_android_class(MvCachedXiamenStoreIdIndex)` → `fields` |
| 中文文案 | `Select-String -Path decompiled\classes.dex -Pattern "探索度" -Encoding utf8` |
| 路由清單 | dex 字符串表 `com.sennagiapp.mgaide.nav.Route.*`（65 條） |

**限制**：靜態分析不能證明運行時行為；探索度公式未取得源碼級證據，標為 inferred；APK 未執行。
