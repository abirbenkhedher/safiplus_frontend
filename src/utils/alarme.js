// ✅ Alarme sonore partagée (popups de rappel : retards, échéances vente occasion)
// Bip d'alarme (Web Audio, aucun fichier son) répété tant que la popup est ouverte
export const demarrerAlarme = () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return () => {};
  const ctx = new AC();
  const bip = (freq, debut) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, debut);
    gain.gain.exponentialRampToValueAtTime(0.12, debut + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, debut + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(debut);
    osc.stop(debut + 0.2);
  };
  const jouer = () => {
    if (ctx.state !== "running") return;
    const t = ctx.currentTime;
    bip(880, t);
    bip(660, t + 0.25);
    bip(880, t + 0.5);
  };
  // Le navigateur peut bloquer le son tant que l'utilisateur n'a pas cliqué dans la page
  const debloquer = () => ctx.resume().catch(() => {});
  ctx.resume().then(jouer).catch(() => {});
  window.addEventListener("pointerdown", debloquer);
  window.addEventListener("keydown", debloquer);
  const id = setInterval(jouer, 2000);
  return () => {
    clearInterval(id);
    window.removeEventListener("pointerdown", debloquer);
    window.removeEventListener("keydown", debloquer);
    ctx.close().catch(() => {});
  };
};
