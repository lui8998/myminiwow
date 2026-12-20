# SPEC_CONTENT_ADDENDUM.md — Chronicles of Dawnshire (v4.0 Titan Architecture)

> 本文件作为 `SPEC.md (v4.0 Titan Architecture)` 的官方数值与内容增补规范，严格对齐 20Hz（50ms/tick）确定性战斗内核与 `src/sim/content/` 强类型模块。
> 所有触发率、内置冷却（ICD，以 Tick 为单位，1 秒 = 20 Ticks）、仇恨倍率与属性修正均已量化并同步落地至：
> - `src/sim/content/engravings.ts`（6 大职业 · 18 枚探索赛季跨界雕刻符文）
> - `src/sim/content/runewords.ts`（12 枚掉落符文梯队 + 12 组暗黑 II × 魔兽底材符文之语）
> - `src/sim/content/legendaryQuests.ts`（2 把殿堂级传说橙武跨副本史诗任务链）

## 一、 6 大职业 · 18 枚「探索赛季（SoD）」跨界雕刻符文表
- 槽位：`CHEST`（胸甲，含跨职责 `roleOverride`）、`HANDS`（护手）、`CLOAK`（披风）。
- 6 大职业跨界职责：
  1. **PALADIN（圣骑士）**：`ENG_PAL_AEGIS_MARTYR`（防骑格挡神圣震波群拉）、`ENG_PAL_CRUSADER_STRIKE`（十字军打击）、`ENG_PAL_BEACON_DAWN`（黎明道标奶骑）。
  2. **WARRIOR（战士）**：`ENG_WAR_GLADIATOR_STANCE`（角斗士剑盾 DPS）、`ENG_WAR_WARBRINGER`（战神战斗中冲锋）、`ENG_WAR_BLOOD_SURGE`（血涌集结呐喊）。
  3. **PRIEST（牧师）**：`ENG_PRI_VOID_METAMORPHOSIS`（虚空化身法系主坦，护甲 x3.8）、`ENG_PRI_PENANCE`（苦修三连发）、`ENG_PRI_VAMPIRIC_DOMINANCE`（暗牧小队吸血回蓝）。
  4. **MAGE（法师）**：`ENG_MAG_CHRONO_HEALER`（时光回溯奥术治疗师，85% 奥伤转治疗 + 倒流 5 秒 30% 伤害）、`ENG_MAG_HOT_STREAK`（炽热连击瞬发炎爆）、`ENG_MAG_LIVING_FROSTFIRE`（霜火活体炸弹）。
  5. **ROGUE（盗贼）**：`ENG_ROG_BLADE_DANCE_TANK`（皮外伤剑舞招架坦，招架自动触发还击剑风）、`ENG_ROG_SHADOWSTEP_KICK`（无共 CD 暗影步自动打断）、`ENG_ROG_DEADLY_BREW`（致命毒药大师）。
  6. **RANGER（游侠）**：`ENG_RAN_ALPHA_BEAR_TANK`（重装巨熊战宠主/副坦）、`ENG_RAN_RAPTOR_MELEE`（双持近战猛禽狂怒）、`ENG_RAN_LONE_SNIPER`（孤狼神射手）。

## 二、 12 组「暗黑 II × 魔兽」底材符文之语配置表
- 严格底材规则：仅白色（`COMMON`）或灰色无暇（`SUPERIOR`）带精确孔数的底材可触发符文之语，且必须按 `runeSequence` 严格顺序镶嵌。
- 12 枚核心符文梯队：
  - 低阶：`EL` (#1)、`TIR` (#2)、`TAL` (#3)、`SOL` (#4)
  - 中阶：`SHAEL` (#5)、`DOL` (#6)、`HEL` (#7)、`UM` (#8)
  - 高阶：`VEX` (#9)、`OHM` (#10)、`LO` (#11)、`JAH` (#12)
- 12 组符文之语：`RW_INSIGHT_OF_NORTHVALE`（北郡眼光）、`RW_SPIRIT_OF_STORMWIND`（王城精神）、`RW_RHYME_BASTION`（铁壁韵律）、`RW_CRIMSON_MALICE`（猩红怨恨）、`RW_GRIEF_OF_THE_FALLEN`（陨王之悔恨）、`RW_ENIGMA_ARCHMAGE_PLATE`（虚空行者之谜团）、`RW_CALL_TO_ARMS`（王城战争召唤）、`RW_INFINITY_CONVICTION`（风暴无限）、`RW_FORTITUDE_GLACIER`（冰川刚毅）、`RW_EXILE_AEGIS`（白银流亡圣盾）、`RW_FAITH_WIND_BOW`（风行者之信心）、`RW_HEART_OF_ELWYN`（远古橡树之心）。

## 三、 2 把殿堂级橙武（Legendary Weapons）跨副本史诗任务链
1. **逐风者·风暴领主的祝福圣剑 (`ITEM_LEG_STORMSEEKER_BLADE`)**：
   - 模型键：`weapon_legendary_twin_prong_thunderblade`
   - 3 步史诗链：左右禁锢腕轮 → 10 块源质镀金锭 + 火焰领主精华 → 召唤隐藏 Boss【风王子桑德拉尔】决战。
   - 传说特效：`雷霆飓风连锁 (Cyclone Chain)` — 28% 触发，1.0s ICD，450 (+0.6 AP) 自然伤害 + 5 目标弹射 + 降攻速 25% + 260% 群体仇恨。
2. **萨弗隆·黑曜炎魔之手 (`ITEM_LEG_SULFURON_WARHAMMER`)**：
   - 模型键：`weapon_legendary_molten_spiked_greatmace`
   - 双形态：碎星物理双手重锤（战/骑） / 焚天法伤权杖（法/牧）。
   - 3 步史诗链：锻造紫装底材【萨弗隆战锤】→ 10 人团本黑曜龙息灌注 → 镶嵌【炎魔之眼】。
   - 传说特效：`净世陨石火球 (Meteor Cataclysm)` — 22% 触发，2.5s ICD，8 码熔岩陨石 920 (+0.85 AP / +1.1 SP) + 6 秒灼烧/友方急速回血火坑。

## 四、 Phase 2 & 3 化学反应验收组合（Vitest 集成测试基准）
1. **无限破抗 · 逐风闪避贼坦 + 时光奥术奶**：盗贼刻【皮外伤】+ 主手【逐风圣剑】+ 副手【猩红怨恨】；法师刻【时光回溯】+ 随从背【风暴无限】与【北郡眼光】。
2. **谜团闪现防骑 + 狂热兽王双坦**：防骑穿【虚空行者之谜团】+ 盾牌【白银流亡圣盾】+ 胸甲刻【殉道者神盾】；游侠刻【兽群首领（巨熊坦）】+【风行者之信心】。
