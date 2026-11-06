package hk.wanyou.guide.core.poi

import com.google.common.truth.Truth.assertThat
import hk.wanyou.guide.core.model.PoiCategory
import org.junit.Test

class PoiDatasetParserTest {

    private val validJson = """
        {
          "version": 1,
          "generatedAt": "2026-01-01",
          "regions": [
            { "id": "hk-island", "name": "港島", "order": 1 },
            { "id": "kowloon", "name": "九龍", "order": 2 }
          ],
          "points": [
            {
              "id": "hk-clock-tower",
              "name": "尖沙咀鐘樓",
              "name_en": "Clock Tower",
              "lat": 22.2952,
              "lng": 114.1694,
              "region_id": "kowloon",
              "category": "landmark",
              "description": "九廣鐵路僅存的記憶"
            }
          ]
        }
    """.trimIndent()

    @Test
    fun `valid dataset parses`() {
        val dataset = PoiDatasetParser.parse(validJson)
        assertThat(dataset.version).isEqualTo(1)
        assertThat(dataset.regions).hasSize(2)
        assertThat(dataset.points).hasSize(1)

        val poi = dataset.points.first()
        assertThat(poi.id).isEqualTo("hk-clock-tower")
        assertThat(poi.nameEn).isEqualTo("Clock Tower")
        assertThat(poi.category).isEqualTo(PoiCategory.LANDMARK)
        assertThat(poi.radiusM).isEqualTo(100)
        assertThat(poi.enabled).isTrue()
    }

    @Test
    fun `unknown category is rejected with message`() {
        val bad = validJson.replace("\"landmark\"", "\"castle\"")
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull()
        assertThat(error).isInstanceOf(PoiDatasetException::class.java)
        assertThat((error as PoiDatasetException).issues.first()).contains("category 非法")
    }

    @Test
    fun `duplicate poi id is rejected`() {
        val bad = """
            {
              "version": 1,
              "regions": [{"id":"a","name":"A"}],
              "points": [
                {"id":"p","name":"P1","lat":22.3,"lng":114.1,"region_id":"a","category":"view"},
                {"id":"p","name":"P2","lat":22.31,"lng":114.11,"region_id":"a","category":"view"}
              ]
            }
        """.trimIndent()
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull()
        assertThat(error).isInstanceOf(PoiDatasetException::class.java)
        assertThat((error as PoiDatasetException).issues.any { it.contains("POI id 重复") }).isTrue()
    }

    @Test
    fun `unknown region reference is rejected`() {
        val bad = validJson.replace("\"region_id\": \"kowloon\"", "\"region_id\": \"mars\"")
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("不存在的区域") }).isTrue()
    }

    @Test
    fun `latitude out of range is rejected`() {
        val bad = validJson.replace("22.2952", "95.0")
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("lat 越界") }).isTrue()
    }

    @Test
    fun `zero radius is rejected`() {
        val bad = validJson.replace(
            "\"category\": \"landmark\"",
            "\"category\": \"landmark\", \"radius_m\": 0",
        )
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("radiusM 必须大于 0") }).isTrue()
    }

    @Test
    fun `oversized radius is rejected`() {
        val bad = validJson.replace(
            "\"category\": \"landmark\"",
            "\"category\": \"landmark\", \"radius_m\": 5000",
        )
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("radiusM 过大") }).isTrue()
    }

    @Test
    fun `blank name is rejected`() {
        val bad = validJson.replace("\"name\": \"尖沙咀鐘樓\"", "\"name\": \"  \"")
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("name 为空") }).isTrue()
    }

    @Test
    fun `zero version is rejected`() {
        val bad = validJson.replace("\"version\": 1", "\"version\": 0")
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("version") }).isTrue()
    }

    @Test
    fun `malformed json produces a single readable issue`() {
        val error = runCatching { PoiDatasetParser.parse("{ not json") }.exceptionOrNull()
        assertThat(error).isInstanceOf(PoiDatasetException::class.java)
        assertThat((error as PoiDatasetException).issues.first()).contains("JSON 解析失败")
    }

    @Test
    fun `empty points array is rejected`() {
        val bad = """
            { "version": 1, "regions": [{"id":"a","name":"A"}], "points": [] }
        """.trimIndent()
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("points 不能为空") }).isTrue()
    }

    @Test
    fun `duplicate region id is rejected`() {
        val bad = """
            {
              "version": 1,
              "regions": [{"id":"a","name":"A"},{"id":"a","name":"A2"}],
              "points": [{"id":"p","name":"P","lat":22.3,"lng":114.1,"region_id":"a","category":"view"}]
            }
        """.trimIndent()
        val error = runCatching { PoiDatasetParser.parse(bad) }.exceptionOrNull() as PoiDatasetException
        assertThat(error.issues.any { it.contains("区域 id 重复") }).isTrue()
    }
}
