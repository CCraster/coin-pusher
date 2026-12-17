/** 数字表示奖额，金币和路线徽章区分奖励类型。 */
export function wheelPrizeLabel(prize) {
  if (typeof prize === 'number') return { text: String(prize), icon: 'coin' };
  if (prize === 'jackpot') return { text: '', icon: 'jackpot' };
  return { text: '+' + String(prize).slice(-1), icon: 'train' };
}

export function drawWheelFace(canvas, prizes, coinImage, stationImage) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);ctx.clearRect(0, 0, w, h);ctx.translate(w / 2, h / 2);
  prizes.forEach((prize, i) => {
    const label = wheelPrizeLabel(prize);if (!label.text) return;
    const station = label.icon === 'train', angle = -Math.PI / 2 + i * Math.PI / 4;
    // 两行奖牌沿同一圈中心排列，给外框留白并让数量避开上方导向桩。
    const radius = 1.16 / (3.49 * 1.17) * w;
    ctx.save();ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
    // 图案与奖额牌保留可见间隔，数字按字形边界在铭牌内居中。
    ctx.font = '700 64px Arial,sans-serif';
    ctx.textAlign = 'center';ctx.textBaseline = 'alphabetic';
    const metrics = ctx.measureText(label.text), iconHeight = 90, gap = 26, plateWidth = 104, plateHeight = 72;
    const image = station ? stationImage : coinImage, aspect = station && image ? image.width / image.height : 1;
    const iconWidth = iconHeight * aspect, top = -(iconHeight + gap + plateHeight) / 2, plateTop = top + iconHeight + gap;
    const rim = ctx.createLinearGradient(0, plateTop, 0, plateTop + plateHeight);
    rim.addColorStop(0, '#e6bf75');rim.addColorStop(.45, '#9f6a2d');rim.addColorStop(1, '#663613');
    ctx.fillStyle = rim;ctx.fillRect(-plateWidth / 2, plateTop, plateWidth, plateHeight);
    const enamel = ctx.createLinearGradient(0, plateTop, 0, plateTop + plateHeight);
    enamel.addColorStop(0, '#4a2813');enamel.addColorStop(1, '#281207');ctx.fillStyle = enamel;
    ctx.fillRect(-plateWidth / 2 + 3, plateTop + 3, plateWidth - 6, plateHeight - 6);
    const baseline = plateTop + (plateHeight + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
    const gold = ctx.createLinearGradient(0, plateTop + 10, 0, plateTop + plateHeight - 10);
    gold.addColorStop(0, '#fff2bc');gold.addColorStop(.55, '#f6cd70');gold.addColorStop(1, '#d99a33');
    ctx.fillStyle = gold;ctx.fillText(label.text, 0, baseline);
    if (image) {
      ctx.save();
      if (!station) { ctx.beginPath();ctx.arc(0, top + iconHeight / 2, iconHeight / 2, 0, Math.PI * 2);ctx.clip(); }
      ctx.drawImage(image, -iconWidth / 2, top, iconWidth, iconHeight);ctx.restore();
    }
    ctx.restore();
  });
}
