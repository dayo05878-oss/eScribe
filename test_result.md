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
        MVP complete. Backend has document CRUD (soft delete) and a curated open-source fonts
        catalog with license filter. Frontend has 3 tabs + editor route.

        Preview URLs (both resolve to the same app):
          - https://font-license-tool.preview.emergentagent.com  (recommended, CORS-friendly)
          - https://537485f5-8a37-4fd5-b28f-b60bc7ad058c.preview.emergentagent.com

        Backend base for curl tests: https://font-license-tool.preview.emergentagent.com/api

        Please verify:
          Backend:
            1. GET /api/  → status ok
            2. POST /api/documents with {title, content_html, content_text, font_family, font_size}
               → 200 + Document, no `_id` in payload
            3. GET /api/documents → list contains new doc with word_count and content_preview
            4. GET /api/documents/{id} → same doc
            5. PUT /api/documents/{id} with {title} → updates title & updated_at bumps
            6. DELETE /api/documents/{id} → success:true, disappears from list
            7. GET /api/fonts → 29 fonts, each has family/license/license_name/category/ttf
            8. GET /api/fonts?license=UBUNTU → only Ubuntu-licensed fonts
            9. GET /api/fonts/licenses → 5 license summaries
           10. GET /api/fonts/search?q=serif → matches any font whose family/desc/category contains "serif"
          Frontend (web preview, mobile viewport 390x844):
            1. Documents tab renders empty state with typewriter image
            2. Tapping "New document" FAB creates a doc via API and routes to /editor/{id}
            3. Editor: title editable, font pill opens picker with 29 fonts, more menu shows export options
            4. Fonts tab: chip filter switches list; OFL badge on Fraunces; tapping badge opens license modal
            5. Settings: default size/PDF page size pickers persist across reloads
        Do NOT test WebView-only concerns (the RichEditor body message on web is expected).
