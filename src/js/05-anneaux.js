// ---------- rings ----------
const RINGS = 30, rings = [];
const ringGeo = new THREE.TorusGeometry(6.5, .85, 10, 36), ringInk = new THREE.TorusGeometry(6.5, 1.25, 10, 36);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
{
  seed = 99; let tries = 0;
  while (rings.length < RINGS && tries++ < 4000) {
    const along = rnd() < .5, k = Math.floor(rnd() * 2 * N) - N, road = k * P + P / 2, o = (rnd() * 2 - 1) * N * P;
    const pos = along ? new V3(road, 0, o) : new V3(o, 0, road);
    pos.y = 12 + rnd() * 48; // entre les immeubles plutôt qu'au-dessus
    if (B.some(b => !b.walk && pos.x > b.min.x - 10 && pos.x < b.max.x + 10 && pos.z > b.min.z - 10 && pos.z < b.max.z + 10 && pos.y < b.max.y + 10)) continue;
    if (rings.some(r => r.pos.distanceTo(pos) < 70)) continue;
    const m = new THREE.Mesh(ringGeo, ringMat); m.add(new THREE.Mesh(ringInk, inkMat));
    m.position.copy(pos); if (!along) m.rotation.y = Math.PI / 2;
    scene.add(m); rings.push({ pos, m, got: false, base: m.rotation.y });
  }
}

