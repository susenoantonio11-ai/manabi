# MANABI Stroke-Order Video Specification

## Requirement
Hiragana, Katakana, and Kanji stroke-order demonstrations must be actual playable video media.

## Reuse
Audit and reuse the existing Kanji stroke-order video player, media model, playback controls, and storage conventions.

## Required controls
- Play / pause
- Replay
- Progress / seek where supported
- Playback speed where supported by the existing component
- Correct stroke sequence and direction
- Accessible labels and keyboard controls

## Prohibited substitute
Do not replace video with a static diagram, GIF, CSS animation, or red stroke overlay and describe it as video.

## Integration
Map each character to its correct video asset using the existing MANABI media architecture. If a video is missing, show a clear unavailable state and report the missing asset; do not fabricate media.
