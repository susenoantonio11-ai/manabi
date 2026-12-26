/** Gambar jembatan buatan MANABI untuk "Kalimat panjang, intinya satu", sama dengan bridge-scene.tsx di web. Tiap keterangan menambah bagiannya. */
import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, G, Path, Text as Word } from "react-native-svg";
import { F } from "./theme";

const COLORS = ["#c71925", "#1c3f73", "#f28f3b", "#1f5f46", "#cf6a4a"];
const PEOPLE = Array.from({ length: 26 }, (_, k) => ({ k, x: 330 + k * 22 + (k % 3) * 3, y: 356 + ((k * 7) % 5) * 3, color: COLORS[k % 5] }));

export function Bridge({ on, label }: { on: (part: string) => boolean; label: string }) {
  const Part = ({ show, children }: { show: boolean; children: ReactNode }) => (show ? <G>{children}</G> : null);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ borderRadius: 16, overflow: "hidden", aspectRatio: 3 }}>
      <Svg width="100%" height="100%" viewBox="0 0 1200 400" fill="none" stroke="#111" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M0 0H1200V400H0z" fill="#d9e6f4" stroke="none" />
        <Path d="M0 232L150 120 250 180 360 96 520 232zM700 232L850 130 960 190 1080 104 1200 200V232z" fill="#a9c7b6" stroke="none" />
        <Path d="M0 232H1200V400H0z" fill="#a9c7e6" stroke="none" />
        <Path d="M430 262h70M560 292h90M700 258h60M380 318h60M620 340h80M770 322h70" stroke="#fff" strokeWidth={4} />
        <Part show={!on("how")}>
          <Path d="M0 214H440V262C430 300 380 330 330 400H0z" fill="#8fb79f" />
          <Path d="M1200 214H760V262C770 300 820 330 870 400H1200z" fill="#8fb79f" />
          <Path d="M470 204V262M600 204V276M730 204V262" strokeWidth={12} />
          <Path d="M400 184H800V204H400z" fill="#c71925" />
          <Path d="M400 166H800M430 166v18M480 166v18M530 166v18M580 166v18M630 166v18M680 166v18M730 166v18M780 166v18" />
        </Part>
        <Part show={on("how")}>
          <Path d="M0 214H270V262C262 300 230 340 200 400H0z" fill="#8fb79f" />
          <Path d="M1200 214H930V262C938 300 970 340 1000 400H1200z" fill="#8fb79f" />
          <Path d="M376 46h22v240h-22zM802 46h22v240h-22z" fill="#c71925" />
          <Path d="M376 84h22M376 122h22M802 84h22M802 122h22" />
          <Path d="M232 184L387 50C470 200 730 200 813 50L968 184" strokeWidth={5} />
          <Path d="M286 138v46M336 95v89M440 116v68M490 150v34M540 163v21M600 167v17M660 163v21M710 150v34M760 116v68M864 95v89M914 138v46" />
          <Path d="M226 184H974V204H226z" fill="#c71925" />
        </Part>
        <Part show={on("which")}>
          <Path d="M26 214v-52l32-24 32 24v52zM104 214V122h50v92zM168 214v-44l28-22 28 22v44z" fill="#fff" />
          <Path d="M44 176h28v20H44zM118 138h22v16h-22zM118 166h22v16h-22zM184 182h24v16h-24z" fill="#f3d27a" />
          <Path d="M976 214v-46l30-22 30 22v46zM1050 214V110h54v104zM1120 214v-54l30-22 30 22v54z" fill="#fff" />
          <Path d="M994 180h24v16h-24zM1066 126h22v16h-22zM1066 156h22v16h-22zM1138 174h24v18h-24z" fill="#f3d27a" />
        </Part>
        <Path d="M548 184v-18h12l8-14h34l10 14h14v18z" fill="#f3d27a" />
        <Path d="M572 166v-12M590 166v-14" />
        <Circle cx={566} cy={184} r={7} fill="#111" />
        <Circle cx={610} cy={184} r={7} fill="#111" />
        <Part show={on("when")}>
          <Path d="M540 22h120v104H540z" fill="#fff" />
          <Path d="M540 22h120v30H540z" fill="#c71925" />
          <Path d="M566 12v20M634 12v20" strokeWidth={6} />
          <Word x={600} y={100} textAnchor="middle" fontFamily={F.y} fontSize={30} fill="#111" stroke="none">きのう</Word>
        </Part>
        <Part show={on("after")}>
          <Path d="M150 300h132v56H150z" fill="#f3d27a" />
          <Path d="M172 356v30M260 356v30" />
          <Word x={216} y={338} textAnchor="middle" fontFamily={F.y} fontSize={28} fill="#111" stroke="none">十年</Word>
          <Path d="M60 386V262h16v124M60 292l16 16M60 324l16 16M60 356l16 16M76 262L176 250M68 262V236M76 262H40v18h20M164 252v22" />
          <Path d="M156 274h16v14h-16z" fill="#c71925" />
        </Part>
        <Part show={on("who")}>
          <Path d="M290 372H930L960 400H262z" fill="#d9d3c4" />
          {PEOPLE.map(({ k, x, y, color }) => (
            <G key={k}>
              <Path d={`M${x - 12} 400v-14c0-22 24-22 24 0v14z`} fill={color} />
              <Circle cx={x} cy={y} r={9} fill="#f0c9a4" />
              <Path d={`M${x - 9} ${y - 1}c0-13 18-13 18 0z`} fill="#111" />
              {k % 5 === 2 && (
                <>
                  <Path d={`M${x + 9} 384l8-62`} />
                  <Path d={`M${x + 17} 322h24v15h-22z`} fill="#fff" />
                  <Circle cx={x + 29} cy={329} r={4} fill="#c71925" stroke="none" />
                </>
              )}
            </G>
          ))}
        </Part>
      </Svg>
    </View>
  );
}
