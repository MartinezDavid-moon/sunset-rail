# `.glb` Low-Poly Assets Drop-in Folder

把下载好的 `.glb` 模型直接丢进这个目录（**无需改代码**），刷新页面自动加载并替换默认 3D 低模：

| 文件名 | 用途 | 推荐来源关键词（CC0 免费） |
| --- | --- | --- |
| `building_a.glb` | 街道左侧/右侧建筑 A | Kenney City Kit / Quaternius Stylized Buildings |
| `building_b.glb` | 街道左侧/右侧建筑 B | Kenney City Kit / Quaternius Stylized Buildings |
| `building_c.glb` | 街道左侧/右侧建筑 C | Kenney City Kit / Quaternius Stylized Buildings |
| `building_d.glb` | 街道左侧/右侧建筑 D | Kenney City Kit / Quaternius Stylized Buildings |
| `tree.glb` | 街道低模树木 | Kenney Nature Kit / Quaternius Trees |
| `lamp.glb` | 街道灯柱 | Kenney City Kit |
| `train.glb` | 障碍物：封闭列车（朝向 `-Z` 或 `+Z` 均可） | Kenney Train Kit / Poly Pizza low-poly tram |
| `barrier.glb` | 障碍物：低栅栏（跳跃越过） | Kenney City Kit barrier |
| `gate.glb` | 障碍物：高横杠（下滑通过） | Poly Pizza overhead gate |
| `coin.glb` | 可拾取金币 | Poly Pizza coin |
| `magnet.glb` | 可拾取磁铁道具 | Poly Pizza magnet |

## 免费 CC0 资产站推荐
- **Kenney.nl**：https://kenney.nl/assets （搜索 *City Kit*, *Train Kit*, *Nature Kit*，导出 `.glb`）
- **Quaternius**：https://quaternius.com/ （低模城市、建筑、角色合集）
- **Poly Pizza**：https://poly.pizza/ （单个 `.glb` 直下，即插即用）

## 自动适配说明
- `src/render/three/assets.ts` 会自动：
  1. 用 `Box3` 计算模型包围盒；
  2. 将模型底面中心对齐到 `y = 0`；
  3. 等比缩放至目标车道/街道槽位尺寸；
  4. 开启投影/受光。
- 任意文件不存在或加载失败时，自动平滑回退到内置程序化 3D 低模，不会报错或白屏。
