export type AudioCue={id:string;startMs:number;endMs:number;text:string;speaker?:string};
export type ChoukaiAsset={assetId:string;audioUrl:string;durationMs:number;cues:AudioCue[];transcriptDefaultVisible:boolean;hiraganaDefaultVisible:boolean};
export function seekToCue(audio:HTMLAudioElement,cue:AudioCue){audio.currentTime=cue.startMs/1000;void audio.play();}
export function clampPlaybackRate(rate:number){return Math.min(2,Math.max(.5,rate));}
/* Requirements:
- Transcript and furigana toggles are independent.
- Do not expose transcript/answer text in exam mode before submit.
- Timestamp cues seek the canonical audio asset.
- Long audio streams/range-requests where supported; avoid full-file buffering.
- TTS is optional; original recording remains authoritative.
*/
