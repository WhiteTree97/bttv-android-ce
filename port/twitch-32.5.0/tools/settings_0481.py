"""0.48.1: 7TV Zero-Width Emotes and 7TV Personal Emotes toggles (Settings > Emotes).
Stored as QUICK_KEYS 5 and 6 (snapshot bits 1024 and 2048), default on."""
import sys
from pathlib import Path
p = Path(sys.argv[1]) / 'smali_classes7/bttv/port/SettingsParity.smali'
s = p.read_text()
E = [
("""    const-string v4, "enable_auto_redeem_channel_points"

    filled-new-array {v0, v1, v2, v3, v4}, [Ljava/lang/String;""",
"""    const-string v4, "enable_auto_redeem_channel_points"

    const-string v5, "enable_7tv_zero_width_emotes"

    const-string v6, "enable_7tv_personal_emotes"

    filled-new-array/range {v0 .. v6}, [Ljava/lang/String;"""),
(""".method static constructor <clinit>()V
    .locals 5""", """.method static constructor <clinit>()V
    .locals 7"""),
# defaults: keys from index 4 on default to enabled
("""    const/4 v6, 0x4

    if-ne v2, v6, :cond_2""", """    const/4 v6, 0x4

    if-lt v2, v6, :cond_2"""),
("""    .line 149
    :cond_0
    new-instance v0, Lbttv/port/-$$Lambda$SettingsParity$vVgg8kIip1MvF1nR0ga5OrW5yXg;""",
"""    .line 149
    :cond_0
    const-string v1, "7TV Zero-Width Emotes"

    const-string v2, "enable_7tv_zero_width_emotes"

    const/4 v3, 0x1

    invoke-static {p0, p1, v1, v2, v3}, Lbttv/port/SettingsParity;->addToggle(Landroid/app/Activity;Lbttv/port/SettingsPage;Ljava/lang/String;Ljava/lang/String;Z)V

    const-string v1, "7TV Personal Emotes"

    const-string v2, "enable_7tv_personal_emotes"

    invoke-static {p0, p1, v1, v2, v3}, Lbttv/port/SettingsParity;->addToggle(Landroid/app/Activity;Lbttv/port/SettingsPage;Ljava/lang/String;Ljava/lang/String;Z)V

    new-instance v0, Lbttv/port/-$$Lambda$SettingsParity$vVgg8kIip1MvF1nR0ga5OrW5yXg;"""),
]
for a, b in E:
    if s.count(a) != 1: sys.exit('anchor %d: %r' % (s.count(a), a[:70]))
    s = s.replace(a, b)
p.write_text(s)
print('settings toggles added')
