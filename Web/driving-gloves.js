(() => {
  "use strict";

  // Isolate the mittens from the approved A illustration on the original 1,254 px grid.
  // The paths follow the dark outlines and exclude the sleeves and wheel behind them.
  const mittenArt = [
    {
      crop: [374, 710, 128, 110],
      center: [435, 764],
      outline: "M 433 716 C 452 714 473 723 484 735 C 494 744 498 755 496 767 " +
        "C 495 774 489 779 482 781 C 486 790 480 800 470 806 " +
        "C 455 817 435 816 420 811 C 409 807 402 799 397 789 " +
        "C 387 790 381 782 380 775 C 376 762 380 747 387 736 " +
        "C 399 721 417 716 433 716 Z"
    },
    {
      crop: [754, 710, 129, 110],
      center: [818, 764],
      outline: "M 821 716 C 802 715 782 724 770 737 C 762 745 757 758 761 769 " +
        "C 764 776 770 781 776 782 C 774 792 781 803 794 810 " +
        "C 807 816 823 816 838 811 C 851 805 859 796 863 788 " +
        "C 873 783 877 774 878 762 C 878 747 870 734 860 726 " +
        "C 849 718 836 715 821 716 Z"
    }
  ];
  const approvedScale = 234 / 744;

  function loadIllustration() {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("无法加载 A 版方向盘手套素材"));
      image.src = "Art/aemeath-approved-gloves-source.png";
    });
  }

  function drawMitten(image, art) {
    const [x, y, width, height] = art.crop;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.translate(-x, -y);

    const outline = new Path2D(art.outline);
    ctx.save();
    ctx.clip(outline);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
    ctx.strokeStyle = "#241b2e";
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.stroke(outline);

    const glove = new PIXI.Sprite(PIXI.Texture.from(canvas));
    glove.anchor.set((art.center[0] - x) / width, (art.center[1] - y) / height);
    glove.scale.set(approvedScale);
    return glove;
  }

  function place(glove, grip) {
    glove.position.set(grip.x, grip.y);
    glove.rotation = grip.turn;
  }

  window.makeDrivingGloves = async function makeDrivingGloves() {
    const illustration = await loadIllustration().catch(() => null);
    const [left, right] = illustration ? mittenArt.map(art => drawMitten(illustration, art))
      : [defaultArt.glove(-1), defaultArt.glove(1)];
    const holder = new PIXI.Container();
    holder.addChild(left, right);

    return {
      holder,
      update(leftGrip, rightGrip) {
        place(left, leftGrip);
        place(right, rightGrip);
      }
    };
  };
})();
