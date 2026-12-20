# Universal Add Material — UI Wireframe Specification

## Page shell
Use the existing MANABI application shell from the supplied references:
- Left sidebar and current navigation.
- Topbar with search, notification, language, profile.
- Breadcrumb back to Learning Center / Course / Class.
- Existing Class tab navigation.
- Existing right quick-action rail where present.

## Main page
Header:
- Title: Add Material
- Access label: Teacher & Official only
- Description: Add, import, and create learning materials for this class.

Workflow bar:
- 1 Import
- 2 Edit
- 3 Preview
- 4 Publish

Main content split:
- Left: import/setup/editor workspace.
- Right: live Class preview.
- Responsive behavior: stack preview below editor on narrow screens.

Import panel:
- Tabs: Upload file / Create manually.
- Dropzone and browse.
- Selected source file card with file type, duration/size, processing status.
- Progress/status area driven by actual backend job response.

Destination:
- Program, Course, Class, Module, Lesson, Subject.
- Show JLPT/JFT fields conditionally based on selected program and actual backend options.

Template cards:
- Video Lesson, Listening, Reading, Grammar, Vocabulary, Practice/Quiz, Custom.
- Cards should show small icon, title, short description, selected state.

Editor:
- Content blocks and media preview.
- Video/audio controls.
- Transcript/subtitle and outline only if returned/supported.
- Question editor using available existing question structures.

Preview:
- Class title and module/lesson context.
- Learning objective / Can-do when configured.
- Rendered content and media.
- Sample exercise/question.
- Student view selector is preview-only.

Footer:
- Save Draft
- Preview Class
- Publish Material

Publish note:
- Explain that published material is linked/distributed to Question Bank and Media Library through the existing platform workflow.
