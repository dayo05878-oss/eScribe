#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Build a mobile app that answers: "Are all document/word-processing fonts protected by intellectual
  property, or are some open-source / free to use?" Concretely: a document/word-processor mobile app
  that only ships with free fonts (curated + Google Fonts live), filter by license, and includes the
  non-proprietary word-processing features common to Word / Corel etc. so files can be freely
  circulated without ads AND opened by mainstream apps with no intermediary.

backend:
  - task: "Documents CRUD"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "GET/POST/PUT/DELETE /api/documents with soft-delete verified via curl. Uses UUID ids and datetime.now(timezone.utc)."
  - task: "Fonts catalog & license filter"
    implemented: true
    working: true
    file: "/app/backend/server.py, /app/backend/fonts_data.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "29 curated open-source fonts (OFL/APACHE/UBUNTU + license details). Verified /api/fonts, /api/fonts?license=UBUNTU, /api/fonts/licenses."

frontend:
  - task: "Tab navigation (Documents, Fonts, Settings)"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/_layout.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "Screenshot verified — 3 tabs render on web preview, matches editorial minimal design."
  - task: "Documents Library screen"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "Empty state, create FAB, list rendering, long-press delete confirmed via screenshot."
  - task: "Font Library with license filter"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/fonts.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "License chip row (All/OFL/Apache/Ubuntu/MIT/Public), font list with license badges, name previewed in the actual font via expo-font remote loading."
  - task: "Rich Text Editor & export"
    implemented: true
    working: true
    file: "/app/frontend/app/editor/[id].tsx, /app/frontend/src/lib/exporters.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "WebView-based editor (react-native-pell-rich-editor), title bar, font pill, autosave, formatting toolbar; export menu produces .pdf/.html/.rtf/.txt via expo-print and offline converters. WebView is native-only so web preview shows a note; toolbar & modals verified via screenshot."
  - task: "Settings screen"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/settings.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "Persistent default font, size, PDF page size via @/src/utils/storage. Verified screenshot."

metadata:
  created_by: "main_agent"
  version: "1.0"
  test_sequence: 0
  run_ui: true

test_plan:
  current_focus:
    - "Documents CRUD"
    - "Fonts catalog & license filter"
    - "Tab navigation (Documents, Fonts, Settings)"
    - "Documents Library screen"
    - "Font Library with license filter"
    - "Rich Text Editor & export"
    - "Settings screen"
  stuck_tasks: []
  test_all: true
  test_priority: "high_first"

agent_communication:
    - agent: "main"
      message: |
        Iteration 3 done. Fixes + 4 new features on top of the previous MVP.

        BUG FIX (P0): The user reported "clicking Untitled document gives me an error — React Native WebView does not support this platform". The editor used react-native-pell-rich-editor (WebView based) which the web preview cannot render. Added a full web fallback: `src/components/web-editor.tsx` renders a contentEditable div on Platform.OS === "web" with its own toolbar (bold/italic/underline/strike/H1-3/lists/quote/alignment/table/undo/redo). The mobile experience via Expo Go is unchanged.

        NEW FEATURES:
        1. Table Support — 5 preset sizes (2×2, 3×3, 4×3, 5×4, 6×5) via a bottom sheet. Works on both native (inserts HTML into RichEditor) and web (inserts into WebEditor via execCommand).
        2. Snippet Presets — snippet composer now has a "Save current" button that persists a preset (style + font family) via storage key `snippet.presets` (JSON array). Presets appear as chips below the styles; tap to load, long-press to delete.
        3. Distraction Timer — appears only when the reading theme is Focus. 25-minute pomodoro with start/pause/reset. Completed sessions bump stats (streak + sessions + minutes). Persisted via `focus.total_minutes`, `focus.streak_days`, `focus.last_day`, `focus.total_sessions`.
        4. Cloud Sync Beta — Emergent Google Auth wired up per playbook.
           New backend endpoints: POST /api/auth/session, GET /api/auth/me, POST /api/auth/logout.
           Documents are user-scoped: when authenticated, list/get/create/update/delete only touch documents where user_id matches the current user; when anonymous, only documents with user_id null are visible (backward-compatible with existing anonymous docs).
           Frontend: `src/lib/auth.tsx` provides AuthProvider + useAuth. Settings tab has a new "CLOUD SYNC · BETA" card with Google sign-in / signed-in state / sign-out.

        Preview URL: https://font-license-tool.preview.emergentagent.com (API base: same host + /api).

        Please verify:
          Backend (regression + auth):
            1. GET /api/  still returns {status: ok}
            2. GET /api/documents  works without auth (anonymous docs)
            3. POST /api/documents  without auth creates a doc with user_id=null (do not assert on user_id, but new doc appears in the anonymous list)
            4. Full CRUD flow anonymous (create → get → put → delete)
            5. GET /api/fonts still returns 29 fonts; UBUNTU filter still returns 1
            6. GET /api/auth/me without Authorization → 401 detail "Not authenticated"
            7. POST /api/auth/session with body {"session_id":"bogus"} → 401 detail "Invalid session"
            8. POST /api/auth/session with body {"session_id":""} → 401 detail "Missing session_id"
            9. POST /api/auth/logout without Authorization → 200 {success: true}
           10. Sending an Authorization header with an invalid token to GET /api/documents still lists the anonymous docs (invalid token is treated as anonymous), NOT 401.
          Frontend (web preview 390x844):
            1. Opening any Untitled document from the Documents list navigates to the editor which now shows a paper-tone canvas with the banner "Preview & light edit. Scan the QR to open in Expo Go…" and a functional contentEditable surface (testID web-editor-surface). No "WebView not supported" text.
            2. Typing in the surface updates the header word/char counter and triggers autosave (Saved timestamp).
            3. Web toolbar (below editor) has 16 buttons including B/I/U/S, H1/H2/H3, list icons, quote, alignment, table (testID web-toolbar-table), undo/redo. Tapping table opens the table modal (editor-table-modal) with 5 size choices; picking 3×3 inserts a table into the editor.
            4. Reading theme picker (editor-theme-toggle) → Focus (editor-theme-focus) hides the sub-bar AND mounts the distraction-timer (testID distraction-timer) with timer-start / timer-stats / timer-reset. Timer stats modal (timer-stats-modal) renders 3 stat boxes.
            5. Snippet composer (editor-more → editor-snippet-open): save preset (snippet-save-preset → snippet-preset-name + snippet-preset-confirm) creates a chip in the PRESETS row; tapping a preset chip loads it (style + font). Long-press deletes.
            6. Settings tab shows a "CLOUD SYNC · BETA" section with a "Sign in with Google" button (setting-sign-in). Do NOT complete the OAuth flow — just verify the button + copy render.

