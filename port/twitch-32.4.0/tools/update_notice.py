"""BTTV CE update notice (top card below the status bar), new in 0.47.0-beta.

Replaces the view construction in AutoUpdateChecker.showNotice() (plain grey bar pinned to the top of
the content view, drawn under the status bar on edge-to-edge screens) with a call to
bttv.updater.UpdateNotice.show(), and adds UpdateNotice and UpdateNotice$Swipe. Behaviour is unchanged:
same activities, same "Later" (clearBanner) and "Update" (opens the update dialog) actions, same
notified/clearBanner bookkeeping. Every anchor must occur exactly once.

Usage: update_notice.py <CE smali root containing smali_classes8>
"""
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent / 'data' / 'smali'
LATER = 'Lbttv/updater/-$$Lambda$AutoUpdateChecker$YFhzbv0NT5-grQh3nr_yU6WL7MA;'
UPDATE = 'Lbttv/updater/-$$Lambda$AutoUpdateChecker$-ByV6vVUJHYb3VdIDbqXuFnoOlo;'
CALL = f'''    :cond_1
    iget-object v3, v1, Lbttv/updater/UpdateRelease;->name:Ljava/lang/String;

    new-instance v4, {LATER}

    invoke-direct {{v4, p0}}, {LATER}-><init>(Lbttv/updater/AutoUpdateChecker;)V

    new-instance v5, {UPDATE}

    invoke-direct {{v5, p0, v0}}, {UPDATE}-><init>(Lbttv/updater/AutoUpdateChecker;Landroid/app/Activity;)V

    invoke-static {{v0, v2, v3, v4, v5}}, Lbttv/updater/UpdateNotice;->show(Landroid/app/Activity;Landroid/view/ViewGroup;Ljava/lang/String;Landroid/view/View$OnClickListener;Landroid/view/View$OnClickListener;)Landroid/view/View;

    move-result-object v3

'''


def main(root):
    folder = Path(root) / 'smali_classes8' / 'bttv' / 'updater'
    path = folder / 'AutoUpdateChecker.smali'
    text = path.read_text()
    if 'Lbttv/updater/UpdateNotice;->show' in text:
        raise SystemExit('already applied')
    start = text.index('.method private showNotice()V')
    end = text.index('.end method', start)
    body = text[start:end]
    a = re.search(r'^    :cond_1\n(?:\s*\.line \d+\n)?\s*new-instance v3, Landroid/widget/LinearLayout;', body, re.M)
    b = body.index('    iput-object v3, p0, Lbttv/updater/AutoUpdateChecker;->banner:Landroid/view/View;')
    if not a or body.count('Landroid/widget/Button;-><init>') != 2 or LATER not in body or UPDATE not in body:
        raise SystemExit('showNotice() does not have the expected 0.46 layout')
    old = body[a.start():b]
    if old.count(':cond_1') != 1 or re.search(r'\bgoto[ /\w]* :(?!goto_0)', old) or ':cond_2' in body[b:]:
        raise SystemExit('unexpected labels in the replaced region')
    new_body = body[:a.start()] + CALL + body[b:]
    path.write_text(text[:start] + new_body + text[end:])
    for name in ('UpdateNotice.smali', 'UpdateNotice$Swipe.smali'):
        target = folder / name
        if target.exists():
            raise SystemExit(target.name + ' already exists')
        shutil.copyfile(HERE / name, target)
    print('update notice: showNotice() now builds the card through UpdateNotice.show()')


if __name__ == '__main__':
    main(sys.argv[1])
