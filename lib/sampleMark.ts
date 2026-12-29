/** The word SAMPLE across a preview, for printables that haven't been bought. */
export function sampleMark(c: CanvasRenderingContext2D, w: number, h: number) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.translate(c.canvas.width / 2, c.canvas.height / 2);
  c.rotate(-Math.atan2(h, w));
  c.font = `800 ${Math.hypot(c.canvas.width, c.canvas.height) / 5.4}px sans-serif`;
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "#1b1d2226";
  c.fillText("SAMPLE", 0, 0);
  c.restore();
}
