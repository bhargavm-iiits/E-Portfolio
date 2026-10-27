"use client";

import { createContext, useEffect, useRef } from "react";
import gsap from "gsap";
import { rig } from "../rig";
import { chapterIndex, MISSION_SEQUENCE } from "../story";

export const MissionPlayback = createContext({ paused: false, toggle: () => {} });
const steps = new Map(MISSION_SEQUENCE.map((mission, index) => [chapterIndex(mission.chapter), index]));
const chapterIndices = MISSION_SEQUENCE.map(mission => chapterIndex(mission.chapter));

export function MissionVideo({ paused, lite, blocked }: { paused: boolean; lite: boolean; blocked: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const layers = [...host.querySelectorAll<HTMLElement>(".nx-mission-film")];
    const videos = layers.map(layer => layer.querySelector("video")!);
    const aperture = host.querySelector<HTMLElement>(".nx-mission-aperture")!;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = matchMedia("(pointer: fine)");
    const displayed = new Set<number>();
    const running = new Set<number>();
    const events = new AbortController();

    function pauseAll() {
      videos.forEach(video => video.pause());
      running.clear();
    }

    function frame() {
      const current = steps.get(rig.chapter);
      const transition = rig.trans;
      const allowMotion = !lite && !preference.matches;
      const blend = transition.on && allowMotion;
      const outgoing = blend ? steps.get(transition.a) : current;
      const incoming = blend ? steps.get(transition.b) : current;
      const t = blend ? transition.t : 1;
      const amount = t * t * (3 - 2 * t);
      const iris = blend && incoming !== undefined && outgoing !== incoming;
      const radius = iris ? amount * (Math.hypot(innerWidth * .506, innerHeight * .514) + 12) : 0;
      const shown = new Set<number>();
      if (outgoing !== undefined) shown.add(outgoing);
      if (incoming !== undefined) shown.add(incoming);

      for (const index of displayed) {
        if (!shown.has(index)) layers[index].hidden = true;
      }
      displayed.clear();
      for (const index of shown) {
        displayed.add(index);
        const front = iris && index === incoming;
        const layer = layers[index];
        layer.hidden = false;
        layer.style.zIndex = front ? "1" : "0";
        layer.style.opacity = blend && incoming === undefined ? String(1 - amount) : "1";
        layer.style.clipPath = front ? `circle(${radius}px at var(--iris-x) var(--iris-y))` : "none";
        const depth = allowMotion && !paused && !blocked;
        const progress = rig.p[chapterIndices[index]];
        const x = depth && finePointer.matches ? rig.pointer.x : 0;
        const y = depth && finePointer.matches ? rig.pointer.y : 0;
        const push = depth ? Math.sin(progress * Math.PI) * .037 : 0;
        const entry = blend ? front ? (1 - amount) * .058 : amount * .034 : 0;
        layer.style.setProperty("--depth-x", `${(x * 16).toFixed(2)}px`);
        layer.style.setProperty("--depth-y", `${(y * 10).toFixed(2)}px`);
        videos[index].style.transform = depth || blend
          ? `translate3d(${(-x * 8).toFixed(2)}px,${((progress - .5) * -9 - y * 5).toFixed(2)}px,0) scale(${(1.04 + push + entry).toFixed(4)})`
          : "none";
      }

      aperture.hidden = !iris;
      if (iris) {
        aperture.style.width = `${radius * 2}px`;
        aperture.style.opacity = String(Math.sin(Math.PI * t) ** 1.42);
      }

      for (const index of running) {
        if (!shown.has(index) || paused || blocked || document.hidden) {
          videos[index].pause();
          running.delete(index);
        }
      }
      for (const index of shown) {
        if (paused || blocked || document.hidden || running.has(index)) continue;
        const video = videos[index];
        running.add(index);
        void video.play().catch(() => {});
      }
    }

    videos.forEach((video, index) => {
      video.addEventListener("loadedmetadata", () => {
        const start = MISSION_SEQUENCE[index].start;
        if (start && video.duration > start + 1) video.currentTime = start;
      }, { signal: events.signal, once: true });
    });
    document.addEventListener("visibilitychange", frame, { signal: events.signal });
    gsap.ticker.add(frame);
    return () => {
      events.abort();
      gsap.ticker.remove(frame);
      pauseAll();
      layers.forEach(layer => { layer.hidden = true; });
      aperture.hidden = true;
    };
  }, [paused, lite, blocked]);

  return (
    <div ref={ref} className="nx-mission-screen" aria-hidden="true">
      {MISSION_SEQUENCE.map(({ chapter, video, poster }) => (
        <div key={chapter} data-film={chapter} className="nx-mission-film" hidden>
          <video src={`/projects/assets/${video.replace(/\.[^.]+$/, "-4k.mp4")}`} poster={`/projects/assets/${poster}`} muted playsInline loop preload="none" />
          <div className="nx-mission-depth" />
        </div>
      ))}
      <div className="nx-mission-aperture" hidden />
    </div>
  );
}
