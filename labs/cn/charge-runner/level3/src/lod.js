// 成批模型的剔除和精细度：近处画精细的，远处画粗的，看不见的不画
import * as T from 'three';
const M = new T.Matrix4(), V = new T.Vector3(), fr = new T.Frustum(), sets = [];
export class Lod {
  // im：已经摆好位置的 InstancedMesh；low：远处用的粗模型；near：切换距离（实例半径的倍数）；far：再远就不画；pad：视锥外多留几米；keep：这个距离以内一律画（投影子的要留）
  constructor(im, { low = null, near = 8, far = 1e9, pad = 6, keep = 0 } = {}) {
    const n = this.n = im.count; Object.assign(this, { near, far, pad, keep }); this.m = [im];
    if (low) { const lo = new T.InstancedMesh(low, im.material, n); lo.renderOrder = im.renderOrder; lo.receiveShadow = im.receiveShadow; im.parent.add(lo); this.m.push(lo); }
    im.geometry.computeBoundingSphere(); const g = im.geometry.boundingSphere; this.s = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { M.fromArray(im.instanceMatrix.array, i * 16); V.copy(g.center).applyMatrix4(M); this.s.set([V.x, V.y, V.z, g.radius * M.getMaxScaleOnAxis()], i * 4); }
    // 每个实例自带的数据：位置矩阵和其他属性，挑选时一起搬
    const at = [['', im.instanceMatrix]]; for (const k in im.geometry.attributes) if (im.geometry.attributes[k].isInstancedBufferAttribute) at.push([k, im.geometry.attributes[k]]);
    this.src = at.map(([, a]) => [a.array.slice(), a.itemSize]);
    this.dst = this.m.map((m, j) => at.map(([k, a]) => { if (j) { if (!k) a = m.instanceMatrix; else m.geometry.setAttribute(k, a = new T.InstancedBufferAttribute(new Float32Array(a.array.length), a.itemSize)); } a.setUsage(T.DynamicDrawUsage); return a; }));
    for (const m of this.m) m.frustumCulled = false; sets.push(this);
  }
  pick(p, pl) {
    const S = this.s, c = [0, 0], two = this.m.length > 1;
    for (let i = 0; i < this.n; i++) {
      const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = S[i * 4 + 3], d = Math.hypot(x - p.x, y - p.y, z - p.z); if (d - r > this.far) continue;
      if (d - r > this.keep) { let ok = true; for (const q of pl) if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant < -(r + this.pad)) { ok = false; break; } if (!ok) continue; }
      const j = two && d > r * this.near ? 1 : 0, k = c[j]++, D = this.dst[j]; for (let a = 0; a < this.src.length; a++) { const [s, w] = this.src[a], t = D[a].array; for (let e = 0; e < w; e++) t[k * w + e] = s[i * w + e]; }
    }
    this.m.forEach((m, j) => { m.count = c[j]; m.visible = c[j] > 0; if (c[j]) for (const a of this.dst[j]) { a.clearUpdateRanges(); a.addUpdateRange(0, c[j] * a.itemSize); a.needsUpdate = true; } });
  }
}
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
export function pickAll(cam) { fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const l of sets) if (shown(l.m[0].parent)) l.pick(cam.position, fr.planes); }
