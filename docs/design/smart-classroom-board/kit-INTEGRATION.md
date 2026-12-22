# Integration instructions for Claude

Integrate this layout into the existing MANABI Smart Classroom.

1. Inspect the current Smart Classroom component and identify the existing board wrapper and avatar asset.
2. Preserve the current page structure, green chalkboard appearance, teak frame, voice controls, Jitsi integration, transcript, Team Sensei, and all lesson logic.
3. Replace only the board's avatar/content layout with the supplied structure and styles.
4. Use the real approved transparent MANABI Sensei asset. Do not generate or substitute a different character.
5. Keep the lesson content within the left 70% area.
6. Position the avatar using the `.sensei-container` values in the CSS: width 27%, height 83%, right 2.5%, bottom 0%.
7. Inspect the actual PNG transparent padding and adjust the image crop/container only if required. Never stretch or distort the character.
8. Verify that both explaining hands, headset, and upper body remain visible and that the avatar does not cover Japanese text or furigana.
9. Test desktop widths 1440px, 1280px, and 1024px, plus tablet and mobile.
10. Do not modify unrelated routes, components, or backend behavior.
