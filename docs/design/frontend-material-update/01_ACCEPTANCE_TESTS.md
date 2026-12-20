# Acceptance Tests

## Visual and navigation
- [ ] Add Material matches MANABI visual language in supplied screenshots.
- [ ] Sidebar, topbar, breadcrumb, Class tabs, and quick action rail remain consistent.
- [ ] No unrelated redesign of other MANABI pages.
- [ ] Responsive layout remains usable.

## Import regression
- [ ] Existing document import still reaches the same backend processing pipeline.
- [ ] Existing audio import still reaches the same AI Worker pipeline.
- [ ] Existing video capability is used if supported by the current backend.
- [ ] Existing upload chunking/resume/retry behavior is not lost.
- [ ] Existing extraction results remain accessible.
- [ ] Existing job status and callback behavior remain intact.

## Editor and templates
- [ ] Import and manual creation lead to the unified editor.
- [ ] Material Template changes content structure only.
- [ ] Classroom Layout Template changes the selected Class layout only.
- [ ] Selecting a Material Template does not unexpectedly change Class layout.
- [ ] Metadata options load from existing data sources where available.
- [ ] Preview renders the actual material content.

## Save and distribution
- [ ] Save Draft uses existing save mechanism.
- [ ] Publish uses existing publish mechanism.
- [ ] Successful publish appears in the intended Class.
- [ ] Question Bank linking works through existing distribution behavior.
- [ ] Media Library linking works through existing distribution behavior.
- [ ] Partial failure is not reported as full success.

## Permissions
- [ ] Official can manage within authorized scope.
- [ ] Teacher can manage assigned classes only.
- [ ] Student cannot access Add Material UI.
- [ ] Student API requests for upload/create/edit/delete/publish are denied by backend.
- [ ] Student cannot download original source documents/audio/video.
- [ ] Student can view/play only assigned published content.

## Performance and reliability
- [ ] Long-running import does not freeze the page.
- [ ] User can navigate away and return to job status if current backend supports it.
- [ ] Error state is clear and does not lose completed extraction results.
- [ ] No duplicate material is created by repeated publish clicks.
- [ ] Existing 5-minute and longer audio tests still pass; test 30/60-minute files where supported.
