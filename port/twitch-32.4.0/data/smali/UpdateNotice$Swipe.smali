.class final Lbttv/updater/UpdateNotice$Swipe;
.super Ljava/lang/Object;
.source "UpdateNotice.java"

# interfaces
.implements Landroid/view/View$OnTouchListener;


# instance fields
.field private downY:F

.field private final later:Landroid/view/View$OnClickListener;


# direct methods
.method constructor <init>(Landroid/view/View$OnClickListener;)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    iput-object p1, p0, Lbttv/updater/UpdateNotice$Swipe;->later:Landroid/view/View$OnClickListener;

    return-void
.end method


# virtual methods
.method public onTouch(Landroid/view/View;Landroid/view/MotionEvent;)Z
    .locals 4

    invoke-virtual {p2}, Landroid/view/MotionEvent;->getActionMasked()I

    move-result v0

    invoke-virtual {p2}, Landroid/view/MotionEvent;->getRawY()F

    move-result v1

    if-nez v0, :cond_0

    iput v1, p0, Lbttv/updater/UpdateNotice$Swipe;->downY:F

    const/4 v0, 0x1

    return v0

    :cond_0
    iget v2, p0, Lbttv/updater/UpdateNotice$Swipe;->downY:F

    sub-float/2addr v1, v2

    const/4 v2, 0x2

    if-ne v0, v2, :cond_1

    const/4 v2, 0x0

    invoke-static {v1, v2}, Ljava/lang/Math;->min(FF)F

    move-result v2

    invoke-virtual {p1, v2}, Landroid/view/View;->setTranslationY(F)V

    const/4 v0, 0x1

    return v0

    :cond_1
    const/4 v2, 0x1

    if-eq v0, v2, :cond_2

    const/4 v2, 0x3

    if-eq v0, v2, :cond_2

    const/4 v0, 0x0

    return v0

    # finger lifted: dismiss when dragged up by a third of the card, otherwise slide back
    :cond_2
    invoke-virtual {p1}, Landroid/view/View;->getHeight()I

    move-result v2

    int-to-float v2, v2

    const/high16 v3, 0x40400000    # 3.0f

    div-float/2addr v2, v3

    neg-float v2, v2

    cmpg-float v3, v1, v2

    if-gez v3, :cond_3

    iget-object v0, p0, Lbttv/updater/UpdateNotice$Swipe;->later:Landroid/view/View$OnClickListener;

    invoke-interface {v0, p1}, Landroid/view/View$OnClickListener;->onClick(Landroid/view/View;)V

    const/4 v0, 0x1

    return v0

    :cond_3
    invoke-virtual {p1}, Landroid/view/View;->animate()Landroid/view/ViewPropertyAnimator;

    move-result-object v0

    const/4 v2, 0x0

    invoke-virtual {v0, v2}, Landroid/view/ViewPropertyAnimator;->translationY(F)Landroid/view/ViewPropertyAnimator;

    move-result-object v0

    invoke-virtual {v0}, Landroid/view/ViewPropertyAnimator;->start()V

    const/4 v0, 0x1

    return v0
.end method
