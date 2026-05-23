# OpenClaw Image Reference Index

This document provides a detailed breakdown of all UI snapshots within the `docs/ImageRefs/` directory. Each entry describes the central interface and features categorized by mathematical quadrants (Q1: Top Right, Q2: Top Left, Q3: Bottom Left, Q4: Bottom Right).

---

## Agents Page

### OpenClaw-AgentsPage-ChannelsTab.png
- **Main View**: Displays the "Channels" tab within the agent details view, listing connected communication platforms (e.g., WhatsApp, Discord).
- **Quadrant 1 (Top Right)**: Agent status indicator, settings/overflow menu, and close icon.
- **Quadrant 2 (Top Left)**: Agent avatar, display name, and unique Agent ID breadcrumbs.
- **Quadrant 3 (Bottom Left)**: List of channel integration cards with platform icons and connection status.
- **Quadrant 4 (Bottom Right)**: Action buttons for "Connect New Channel" and "Refresh Status".

### OpenClaw-AgentsPage-CronJobs-Tab.png
- **Main View**: "Cron Jobs" tab listing scheduled tasks specific to the selected agent.
- **Quadrant 1 (Top Right)**: "New Agent Job" button and manual sync icon.
- **Quadrant 2 (Top Left)**: Navigation tabs (Overview, Skills, Tools, **Cron Jobs**, etc.).
- **Quadrant 3 (Bottom Left)**: Table of scheduled jobs showing name, frequency, and last run timestamp.
- **Quadrant 4 (Bottom Right)**: Individual job action toggles (Enable/Disable) and edit links.

### OpenClaw-AgentsPage-FilesTab.png
- **Main View**: "Files" tab showing a file browser interface for agent-specific knowledge and attachments.
- **Quadrant 1 (Top Right)**: File search bar and sort/view options (Grid/List).
- **Quadrant 2 (Top Left)**: Directory path breadcrumbs and "Upload File" button.
- **Quadrant 3 (Bottom Left)**: File list showing name, extension icon, and file size.
- **Quadrant 4 (Bottom Right)**: Bulk action menu and individual file download/delete icons.

### OpenClaw-AgentsPage-OverviewTab.png
- **Main View**: The primary "Overview" tab displaying core agent metadata, model configuration, and system prompt.
- **Quadrant 1 (Top Right)**: "Edit Agent Profile" button and "Active/Idle" status switch.
- **Quadrant 2 (Top Left)**: High-resolution agent avatar and primary display identity.
- **Quadrant 3 (Bottom Left)**: Long-form agent description and model parameter fields (Temperature, Max Tokens).
- **Quadrant 4 (Bottom Right)**: Usage summary stats (Total Messages, Runtime, Cost).

### OpenClaw-AgentsPage-SkillsTab-and-List.png
- **Main View**: "Skills" tab presenting a filterable grid of capabilities (Search, Memory, Shell, etc.).
- **Quadrant 1 (Top Right)**: Multi-select filters for skill status: "Ready", "Needs Setup", "Disabled".
- **Quadrant 2 (Top Left)**: Skill-specific search input and tab header.
- **Quadrant 3 (Bottom Left)**: Grid of skill cards with capability icons and short descriptions.
- **Quadrant 4 (Bottom Right)**: Configuration gear icon and activation toggle for each skill.

### OpenClaw-AgentsPage-ToolsTab(1).png & OpenClaw-AgentsPage-ToolsTab(2).png
- **Main View**: "Tools" tab showcasing active MCP (Model Context Protocol) tools and built-in functions.
- **Quadrant 1 (Top Right)**: "Register MCP Tool" button and global tool search.
- **Quadrant 2 (Top Left)**: Categorized tool navigation (Network, System, Files, Custom).
- **Quadrant 3 (Bottom Left)**: List of available tools with manifest details and required permissions.
- **Quadrant 4 (Bottom Right)**: Parameter schema preview and "Test Tool" execution button.

---

## Infrastructure & Nodes

### OpenClaw-InfraPage-gateway-network-auth-tls-schema-nodes.png
- **Main View**: Infrastructure management dashboard for the gateway, network ports, and authentication protocols.
- **Quadrant 1 (Top Right)**: Real-time network health monitor and "Restart Gateway" control.
- **Quadrant 2 (Top Left)**: Sidebar navigation ("Infrastructure" active) and gateway version info.
- **Quadrant 3 (Bottom Left)**: TLS/SSL certificate management and authentication token table.
- **Quadrant 4 (Bottom Right)**: "Schema Nodes" list showing active data structures and graph nodes.

### OpenClaw-NodesPage-DevicesPairedList-NodesOfPairednLive.png
- **Main View**: "Nodes" page displaying the inventory of paired devices and their live connectivity status.
- **Quadrant 1 (Top Right)**: "Pair Device" wizard trigger and Bluetooth/Network scan icons.
- **Quadrant 2 (Top Left)**: Device category filters and total device count.
- **Quadrant 3 (Bottom Left)**: Paired device list with OS icons, device names, and IP addresses.
- **Quadrant 4 (Bottom Right)**: Live signal strength (dBm) and "Unpair" action buttons.

### OpenClaw-NodesPage-ExecApprovals-ExecNodeBindings.png
- **Main View**: Security interface for "Execution Approvals" and "Node Bindings," managing remote command permissions.
- **Quadrant 1 (Top Right)**: "Global Security Policy" shortcut and notification bell for new requests.
- **Quadrant 2 (Top Left)**: Sub-tabs: "Approvals" (Pending) and "Bindings" (Persistent).
- **Quadrant 3 (Bottom Left)**: Queue of execution requests showing originating node and command string.
- **Quadrant 4 (Bottom Right)**: "One-time Approve", "Always Allow", and "Deny" security controls.

---

## Dashboard & Usage

### OpenClaw-OverviewPage(1)-GatewayAccess-HandshakeSnapshot-Cost-View.png
- **Main View**: Central "Overview" dashboard featuring the "Handshake Snapshot" and real-time cost analysis.
- **Quadrant 1 (Top Right)**: Timeframe selector (D/W/M) and cumulative cost counter ($).
- **Quadrant 2 (Top Left)**: Gateway status "Handshake" visualization and uptime stats.
- **Quadrant 3 (Bottom Left)**: Recent gateway access logs and handshake success rate chart.
- **Quadrant 4 (Bottom Right)**: Cost distribution pie chart by agent and model provider.

### OpenClaw-OverviewPage(2)-RecenSessions-ATTENTION_BAR-EVENT_LOG(RT)-GATEWAY_LOGS.png
- **Main View**: Advanced Overview view with the "Attention Bar" and real-time streaming "Event Log".
- **Quadrant 1 (Top Right)**: "Live Logs" window toggle and debug mode switch.
- **Quadrant 2 (Top Left)**: "Attention Bar" showing critical system alerts and pending tasks.
- **Quadrant 3 (Bottom Left)**: List of most recent active sessions with quick-resume links.
- **Quadrant 4 (Bottom Right)**: Real-time (RT) Event Log stream showing system-wide activities.

### OpenClaw-UsagePage-Overview-MSGS_CNT-THROUGHPUT-CACHE_HIT_RT-ERR_RT-AVG_COST-ETC.png
- **Main View**: Performance and cost analytics dashboard with message counts and throughput trends.
- **Quadrant 1 (Top Right)**: "Export Analytics" button and refresh frequency settings.
- **Quadrant 2 (Top Left)**: Key performance indicators (KPIs): Total Messages, Avg Response Time.
- **Quadrant 3 (Bottom Left)**: Throughput (tokens/sec) and Error Rate (%) line graphs.
- **Quadrant 4 (Bottom Right)**: Cache hit rate gauge and detailed cost-per-message breakdown.

---

## Chat & Interaction

### OpenClaw-MainChat-Fullscreen-LeftSidebarOpen-SCROLL_THINKING_TOOLUSE_CRON_ICONS_TOPRIGHT.png
- **Main View**: Primary fullscreen chat interface with a centered message stream and active conversation.
- **Quadrant 1 (Top Right)**: Status icons for "Thinking", "Tool-use", and "Cron Jobs" active state.
- **Quadrant 2 (Top Left)**: Expanded sidebar showing session history and agent switcher.
- **Quadrant 3 (Bottom Left)**: Message composer with attachment, emoji, and voice-to-text icons.
- **Quadrant 4 (Bottom Right)**: "Scroll to Bottom" indicator and message timestamp/delivery status.

### OpenClaw-SearchModal.png (Variants 1-4)
- **Main View**: Centered, floating "Omnibox" search modal for global navigation and discovery.
- **Quadrant 1 (Top Right)**: Keyboard shortcut legends (Cmd+K, Esc, Enter).
- **Quadrant 2 (Top Left)**: Search input with auto-suggest and recent query history.
- **Quadrant 3 (Bottom Left)**: Grouped results list (Agents, Settings, Sessions, Docs).
- **Quadrant 4 (Bottom Right)**: Selected item preview pane or quick action context menu.

### OpenClaw-MD_PREVIEW_MODAL.png
- **Main View**: Pop-up modal window rendering Markdown content for review or documentation purposes.
- **Quadrant 1 (Top Right)**: Window controls (Minimize, Maximize, Close) and "Edit" button.
- **Quadrant 2 (Top Left)**: Modal header with file/item name and "Raw" view toggle.
- **Quadrant 3 (Bottom Left)**: Rendered Markdown body with styled headers, lists, and links.
- **Quadrant 4 (Bottom Right)**: "Copy Content" and "Confirm/Close" action buttons.

---

## Settings & Memory

### OpenClaw-SettingsPage(1)-Quick_Settings-Thinking-ModelOptions-ChannelConnections-SecurityConfig-ToolProfile.png
- **Main View**: "Quick Settings" tab for rapid adjustment of model behavior and core connections.
- **Quadrant 1 (Top Right)**: "Revert to Default" and "Apply Changes" global buttons.
- **Quadrant 2 (Top Left)**: Navigation categories: General, Appearance, **Quick Settings**, Privacy.
- **Quadrant 3 (Bottom Left)**: Sliders for "Thinking Depth" and model provider selection dropdowns.
- **Quadrant 4 (Bottom Right)**: Security policy summaries and "Tool Profile" selector.

### OpenClaw-SettingsPage(2)-Personal_Details-Agent_Icon-Appearance_Theme_Mode_TextSize-Automations(tasks_skills_MCPs).png
- **Main View**: Personalization settings focusing on UI appearance, theme, and agent identity.
- **Quadrant 1 (Top Right)**: Live theme preview window (Light/Dark/Custom).
- **Quadrant 2 (Top Left)**: Agent avatar uploader and display name editor.
- **Quadrant 3 (Bottom Left)**: Theme mode selector and font scale (Text Size) controls.
- **Quadrant 4 (Bottom Right)**: "Automations" management links for Tasks, Skills, and MCP servers.

### OpenClaw-SettingsPage(3)-ContextProfile-(BootstrapContext-PersonalitySettings)-Current_Values-CustomConfig-BoostrapPerFile_TOTAL_FOLLOWUPTURNS.png
- **Main View**: Advanced "Context Profile" configuration for managing agent behavior and bootstrap logic.
- **Quadrant 1 (Top Right)**: "Export Profile" JSON and "Import" wizard.
- **Quadrant 2 (Top Left)**: Profile name editor and "Active Profile" indicator.
- **Quadrant 3 (Bottom Left)**: "Personality Settings" textarea and "Bootstrap Context" per-file rules.
- **Quadrant 4 (Bottom Right)**: "Total Follow-up Turns" counter and "Custom Config" JSON validator.

### OpenClaw-DreamingPage-AdvancedTab-DailyLogReview-DEDUPE_FROM_LOG-WAITING_FOR_PROMO-RECENT_PROMOS.png
- **Main View**: "Dreaming" page (Advanced Tab) dedicated to log deduplication and insight extraction.
- **Quadrant 1 (Top Right)**: "Run Deduplication" trigger and process progress bar.
- **Quadrant 2 (Top Left)**: Tabs: Diary, **Advanced**. Date range for log review.
- **Quadrant 3 (Bottom Left)**: "Waiting for Promotion" list of extracted insights.
- **Quadrant 4 (Bottom Right)**: "Recent Promotions" list showing items moved to long-term memory.

### OpenClaw-DreamingPage-DiaryTab-Dreams-IMPORTED_INSIGHTS_MEMORY_PALACE.png
- **Main View**: "Dreaming" page (Diary Tab) showing processed insights and "Memory Palace" entries.
- **Quadrant 1 (Top Right)**: "Export Diary" and "Memory Palace Settings" buttons.
- **Quadrant 2 (Top Left)**: Calendar navigation and "Dream" search.
- **Quadrant 3 (Bottom Left)**: Feed of "Dreams" (Imported Insights) with semantic tags.
- **Quadrant 4 (Bottom Right)**: Link to the 3D "Memory Palace" visualization.

---

## Miscellaneous

### OpenClaw-CronJobsPage_List_ScheduledJobs_RunHistory_NEW_JOB_BTN-NEXT_WAKE_LOG-REFRESH_BTN.png
- **Main View**: Global "Cron Jobs" management center for all system and agent tasks.
- **Quadrant 1 (Top Right)**: "Create New Job" button and "Refresh" dashboard icon.
- **Quadrant 2 (Top Left)**: Active/Paused job summary count.
- **Quadrant 3 (Bottom Left)**: Detailed job execution table with history and failure logs.
- **Quadrant 4 (Bottom Right)**: "Next Wake" countdown log and scheduler health status.

### OpenClaw-InstancesPage-ConnectedInstancesView-OS_INFO-INSTANCE_ID-PresenceBeacons.png
- **Main View**: Dashboard listing all connected OpenClaw instances across different platforms.
- **Quadrant 1 (Top Right)**: Global search for instances and "Instance Discovery" toggle.
- **Quadrant 2 (Top Left)**: Total connected instances count and "Live" status filter.
- **Quadrant 3 (Bottom Left)**: Instance cards showing OS details (Win/Mac/Linux), Version, and ID.
- **Quadrant 4 (Bottom Right)**: "Presence Beacons" showing last seen activity and signal strength.

### OpenClaw-SessionsPage-ACTIVESNDEFAULTS-StatusKEY_LABEL_KIND_RUNTIME_UPDATETME_COPMACTION_THINKING_FAST_VERBOSE_REASONING.png
- **Main View**: "Sessions" management page for active and historical interaction threads.
- **Quadrant 1 (Top Right)**: "Thinking Mode" selector (Fast/Verbose/Reasoning) and "New Session" button.
- **Quadrant 2 (Top Left)**: List filters: Active, Defaults, Archived.
- **Quadrant 3 (Bottom Left)**: Session table showing Key, Label, Kind, Runtime, and Update Time.
- **Quadrant 4 (Bottom Right)**: Action column for session resumption, settings, and deletion.

### OpenClaw-SkillsPage-SkillsList-Filterable_ALL_READY_NEEDSSETUP_DISABLED.png
- **Main View**: Global "Skills" inventory with a robust filtering and setup interface.
- **Quadrant 1 (Top Right)**: Filter chips for "All", "Ready", "Needs Setup", "Disabled".
- **Quadrant 2 (Top Left)**: "Skills" title and keyword search field.
- **Quadrant 3 (Bottom Left)**: Skill list with detailed cards showing dependencies and version.
- **Quadrant 4 (Bottom Right)**: "Bulk Setup" and "Enable All" management tools.
