/** Kereta MANABI: gambar 3D yang berulang terus selama layarnya terbuka. Berkasnya ada di dalam aplikasi, jadi tidak perlu internet. */
import { useIsFocused } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { AppState, StyleSheet, View } from "react-native";
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { Pic } from "./parts";
import { C } from "./theme";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro membaca berkas lewat require */
export const POSTER = require("../../assets/kereta/kereta.webp") as number;
const FILM = require("../../assets/kereta/kereta.mp4") as number;
/** Gambarnya 412 x 915. */
export const TALL = 915 / 412;

export function Kereta({ width, height, still }: { width: number; height: number; still: boolean }) {
  // Selalu menutupi layar, dan keretanya tetap di bawah: yang terpotong hanya langit di atasnya
  const w = Math.max(width, height / TALL);
  const box = { position: "absolute", bottom: 0, left: (width - w) / 2, width: w, height: w * TALL } as const;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#ffd92f", overflow: "hidden" }]}>
      <Pic source={POSTER} style={box} />
      {!still && <Film style={box} />}
    </View>
  );
}
function Film({ style }: { style: object }) {
  const open = useIsFocused();
  const player = useVideoPlayer(FILM, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = "mixWithOthers";
  });
  useEffect(() => {
    const sync = () => (open && AppState.currentState !== "background" ? player.play() : player.pause());
    sync();
    const sub = AppState.addEventListener("change", sync);
    return () => sub.remove();
  }, [open, player]);
  return <VideoView player={player} style={style} contentFit="fill" nativeControls={false} surfaceType="textureView" />;
}

const LEAF = "M-0.223 0.168L-0.397 0.211L-0.264 0.091L-0.336 0.050L-0.483 -0.025L-0.763 -0.162L-0.451 -0.173L-0.290 -0.178L-0.438 -0.394L-0.598 -0.738L-0.294 -0.510L-0.113 -0.320L-0.102 -0.643L0.000 -1.050L0.102 -0.643L0.113 -0.320L0.295 -0.510L0.598 -0.738L0.438 -0.394L0.290 -0.178L0.451 -0.173L0.763 -0.162L0.483 -0.025L0.337 0.044L0.264 0.091L0.397 0.211L0.223 0.168L0.035 0.200L0.030 0.750L-0.030 0.750L-0.035 0.200Z";
/** Lis bawah: garis kuning dan putih melengkung, biru nila, dan bayangan daun momiji. */
export function Band({ width, height }: { width: number; height: number }) {
  const leaf = (x: number, y: number, r: number, k: number, fill: string) => <Path key={`${x}-${y}`} d={LEAF} transform={`translate(${x} ${y}) rotate(${r}) scale(${k})`} fill={fill} />;
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={width} height={height} viewBox={`0 0 412 ${(height * 412) / width}`}>
      <Defs>
        <LinearGradient id="nila" x1="0" x2="1" y1="0" y2="1"><Stop offset="0" stopColor="#2750b8" /><Stop offset="1" stopColor="#16245a" /></LinearGradient>
        <ClipPath id="lis"><Path d="M0 40Q206 -2 412 40V400H0Z" /></ClipPath>
      </Defs>
      <Path d="M0 28Q206 -14 412 28V60H0Z" fill={C.yellow} />
      <Path d="M0 34Q206 -8 412 34V60H0Z" fill={C.white} />
      <G clipPath="url(#lis)">
        <Rect width={412} height={400} fill="url(#nila)" />
        {leaf(28, 66, -20, 40, "#ffffff16")}{leaf(112, 38, 35, 20, "#ffffff1c")}{leaf(206, 38, -12, 12, C.yellow)}{leaf(300, 38, -40, 20, "#ffffff1c")}{leaf(388, 62, 25, 44, "#ffffff16")}{leaf(150, 136, 60, 36, "#ffffff12")}{leaf(262, 140, -15, 30, "#ffffff12")}
      </G>
    </Svg>
  );
}
