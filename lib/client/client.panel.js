window.__ModuleLoader__.load({
  id: '@initializeqwq/dsh-ssh-workspace',
  chunk: 'client.panel.js',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    /** @chunk client.panel.js */
    const CHUNK = Object.freeze({
      name: 'client.panel.js',
      borrows: Object.freeze([
        'API',
        'fetchJson',
        'fetchReportText',
        'RemoteMarkIcon',
        'GitHubIcon',
        'ExternalLinkIcon',
        'provenanceText',
        'DialogSlot',
        'DirectoryBrowser',
        'HostEditor',
        'ServerIcon',
        'FolderIcon',
        'RefreshIcon',
        'CloseIcon',
        'GlobeIcon',
        'MENU_GLYPH_PATHS',
        'useMenuKeyboard',
        'useDialogA11y',
        'modalLayer',
        'backdropDismiss',
        'sshHostChoices',
        'RemoteHostPicker',
        'SshConfigImportDialog',
        'ReportDialog',
        'notifyUser',
        'toastError',
        'useTransferActionsSlot',
        'syncRemoteWorkspaceMarks',
        'capabilityNotes',
        'applyPreferences',
        'noteServerCompatibility',
      ]),
    })

    Object.defineProperty(exports, 'CHUNK', { value: CHUNK })

    const React = require('react')
    const { jsx, jsxs, Fragment } = require('react/jsx-runtime')

    // The panel is the one surface that is always on screen once the sidebar row
    // is clicked, but it is still not needed to BOOT the plugin: the sidebar row
    // and the file-tree bridges are. Splitting it out keeps 1,551 lines of
    // dashboard out of the parse that every page load pays for.
    //
    // Everything below is reached through the main bundle by package id
    // (tests/client-chunk-smoke.mjs proves that channel). The list is longer
    // than the dialogs' because the panel is the plugin's centre: it renders
    // the host cards, opens the three dialogs, drives the transfer-queue entry,
    // and repaints the sidebar marks after every status poll.
    const {
      API,
      fetchJson,
      fetchReportText,
      RemoteMarkIcon,
      GitHubIcon,
      ExternalLinkIcon,
      provenanceText,
      DialogSlot,
      DirectoryBrowser,
      HostEditor,
      ServerIcon,
      FolderIcon,
      RefreshIcon,
      CloseIcon,
      GlobeIcon,
      MENU_GLYPH_PATHS,
      useMenuKeyboard,
      useDialogA11y,
      modalLayer,
      backdropDismiss,
      sshHostChoices,
      RemoteHostPicker,
      SshConfigImportDialog,
      ReportDialog,
      notifyUser,
      toastError,
      useTransferActionsSlot,
      syncRemoteWorkspaceMarks,
      capabilityNotes,
      // Published by the main bundle: the tree bridge decides synchronously, so
      // every saved preference has to reach it without a reload.
      applyPreferences,
  noteServerCompatibility,
    } = require('@initializeqwq/dsh-ssh-workspace')

    // =========================================================================
    // Main panel
    // =========================================================================
    // Two areas of the panel are chunks of their own; their declarations live
    // beside the boot set in `client.chunks.js`, and what they borrow is
    // checked by `node scripts/client-map.mjs --check-deps`. `React.lazy` is
    // the same channel the dialogs use — the second argument is load-bearing for
    // the same reason: a chunk that fails to load must not leave the panel
    // suspended forever.
    const forwardsModule = () => require.async('./client.forwards.js')
    const LazyForwardsSection = React.lazy(async () => {
      const loaded = await forwardsModule()
      return { default: loaded.ForwardsSection }
    })
    const panelAuditModule = () => require.async('./client.panel-audit.js')
    const LazyAuditPane = React.lazy(async () => {
      const loaded = await panelAuditModule()
      return { default: loaded.AuditPane }
    })

    /**
     * Where the panel's three exits and its one ask point.
     *
     * Hard-coded because the browser bundle cannot read package.json, and pinned by
     * `tests/client-shape-smoke.mjs` against the package's own `repository` field —
     * a repository that moves shows up as a red test instead of a 404 a user finds.
     * `tree/main` and `blob/main` are spelled out rather than derived: a link that
     * guesses the default branch sends readers to a 404 on a repository that renamed
     * it, and the branch is a fact, not a computation.
     */
    const REPOSITORY_URL = 'https://github.com/InitializeQwQ/dsh-ssh-workspace'
    const ABOUT_LINKS = Object.freeze({
      star: REPOSITORY_URL,
      items: Object.freeze([
        // No "repository" link: the Star row above already IS one, and two ways out
        // to the same page in one strip read as two different destinations.
        Object.freeze({ key: 'about.docs', href: `${REPOSITORY_URL}/tree/main/docs` }),
        Object.freeze({ key: 'about.changelog', href: `${REPOSITORY_URL}/blob/main/CHANGELOG.md` }),
      ]),
    })

    /**
     * The host alias a `ssh://` workspace path belongs to, or null.
     *
     * A one-line parse on purpose, not the kernel's `remoteTargetOf`: that name is
     * filled in by the boot chunks, and this file is a chunk that loads later, so
     * borrowing it would make the panel depend on the republish list — the exact
     * trap that turned the marks calls into silent no-ops. Only the alias is needed
     * here, and it is the leading segment by definition.
     */
    function workspaceAliasOf (workspacePath) {
      const match = /^ssh:\/\/([^/]+)\//u.exec(String(workspacePath))
      return match === null ? null : match[1]
    }

    /**
     * The alias of a workspace whose host is no longer in the host list, or null.
     *
     * The host list is the only authority: a workspace pointing at an alias that is
     * not in it cannot be connected to at all, so every operation on it fails with
     * an unknown-host error rather than anything the user can act on. The red mark
     * names that cause before the failure does.
     *
     * Only consulted when the listing is COMPLETE. An unreadable store, or config
     * entries skipped while parsing, would turn "I could not look" into "it is
     * gone" — and a red mark nobody can explain is worse than no mark.
     */
    function missingHostOf (workspacePath, knownAliases, listingComplete) {
      if (!listingComplete) return null
      const alias = workspaceAliasOf(workspacePath)
      if (alias === null) return null
      return knownAliases.has(alias) ? null : alias
    }

    /**
     * The red exclamation shown before a workspace whose host is gone.
     *
     * `role="img"` plus `aria-label`, not a bare glyph: an exclamation mark read as
     * text says nothing about which host is missing, and a `title` alone is
     * unreachable from a keyboard.
     */
    function MissingHostMark ({ alias, text }) {
      const label = text.replace('{alias}', alias)
      return jsx('span', {
        className: 'sshwsp-hostgone',
        role: 'img',
        'aria-label': label,
        title: label,
        children: '!',
      })
    }

    // Ids for the tip bubbles. A module counter, not React.useId: this chunk is
    // loaded into whatever React the Host ships, and the mark only has to be
    // unique among the marks on screen — it never crosses a hydration boundary
    // where a server-rendered id would have to match.
    let tipSeq = 0

    /**
     * An explanation kept one gesture away, for a rule too long to sit inline.
     *
     * A `title` attribute was the previous answer and it failed twice: a tooltip
     * that only appears on hover is unreachable from a keyboard, and a rule the
     * user never hovers is a rule the user never learns. The mark is therefore
     * focusable and the bubble opens on focus as well, with the text wired up
     * through `aria-describedby` so it is read out rather than only shown.
     *
     * `preventDefault` on click matters: one of the three call sites sits inside
     * a `<label>`, where a click on a focusable child would otherwise toggle the
     * checkbox the explanation belongs to.
     *
     * Only static text belongs here. A live value — a port probe result, a save
     * outcome — has to stay on screen; hiding it behind a gesture means the user
     * sees the consequence without the cause.
     */
    function TipMark ({ label, text }) {
      const idRef = React.useRef(null)
      if (idRef.current === null) {
        tipSeq += 1
        idRef.current = `sshwsp-tip-${tipSeq}`
      }
      const id = idRef.current
      return jsxs('span', {
        className: 'sshwsp-tipwrap',
        children: [
          jsx('span', {
            className: 'sshwsp-tipmark',
            tabIndex: 0,
            'aria-label': label,
            'aria-describedby': id,
            onClick: (event) => { event.preventDefault() },
            children: '?',
          }),
          jsx('span', { className: 'sshwsp-tip', id, role: 'tooltip', children: text }),
        ],
      })
    }

    /**
     * The two questions "delete" asks, rendered inside the armed row.
     *
     * Both start checked — that is what the word means — and both can be cleared
     * independently, because the four combinations are all legitimate answers:
     * drop the record and take its sessions out too, drop the record but leave the
     * sessions where they are, or keep the record and only clear the sessions.
     * With both cleared there is nothing left to do, so the caller disables the
     * confirm button instead of quietly doing one of the two.
     *
     * The sessions box says ARCHIVE in its tooltip: DSH has no session-delete API,
     * so the files stay on disk and only the listing entries go away. Promising a
     * deletion that does not happen is worse than a wordier tooltip.
     *
     * `t` is a prop for the same reason it is on `MissingHostMark`: this is module
     * scope inside the chunk, and the translator arrives with the panel's props.
     */
    function DiscardChoices ({ t, record, sessions, busy, onRecord, onSessions }) {
      return jsxs(Fragment, { children: [
        jsx('label', {
          className: 'sshwsp-check',
          title: t('workspace.deleteRecordHint'),
          children: [
            jsx('input', {
              type: 'checkbox',
              checked: record,
              disabled: busy,
              onChange: (event) => onRecord(event.target.checked),
            }),
            jsx('span', { children: t('workspace.deleteRecord') }),
          ],
        }),
        jsx('label', {
          className: 'sshwsp-check',
          title: t('workspace.deleteSessionsHint'),
          children: [
            jsx('input', {
              type: 'checkbox',
              checked: sessions,
              disabled: busy,
              onChange: (event) => onSessions(event.target.checked),
            }),
            jsx('span', { children: t('workspace.deleteSessions') }),
          ],
        }),
      ]})
    }

    /**
     * Whether the panel renders its own "Remote environment self-check" section.
     *
     * Turned off on request: one section per probed host, plus a button, for
     * information that is advisory at best — a missing `rg` is a property of that
     * machine, not of this session.
     *
     * It is a gated-off TREE, not a deleted or commented-out one, for a specific
     * reason. Every assertion in `client-shape-smoke` greps this file, so a block
     * turned into comments would keep all of them green while rendering nothing:
     * the suite would describe a section that does not exist. Gating keeps the
     * tree parseable and makes "is it on" a single named value that the suite
     * pins. Flipping it back to `true` restores the section exactly as it was,
     * including the per-card disclosure and the `/status`-first rows.
     *
     * Nothing is lost by hiding it. The same rows remain reachable through the
     * advisory block under the status dot, the diagnostic report
     * (`advisory (not counted in the verdict):`), `GET /self-check`, and the
     * `selfCheck` field of `ssh_workspace_status`. No fact became invisible; the
     * panel just stopped repeating one it had no verdict attached to.
     *
     * @type {boolean}
     */
    const SHOW_SELF_CHECK_SECTION = false

    /** How many rows a section shows before it starts scrolling. */
    const LIST_CAP = 5

    /** Layout effect when there is a DOM, plain effect otherwise. */
    const useLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

    /**
     * Cap a section at LIST_CAP visible rows and scroll the rest.
     *
     * A `slice(0, 5)` would silently drop rows, which for a control panel is
     * worse than a long list: a tunnel you cannot see is a tunnel you cannot
     * turn off. The cap is a viewport, not a truncation — every row stays
     * reachable by scrolling, so it never removes an action.
     *
     * The height is MEASURED, not assumed. Rows in these sections are not a
     * uniform height: a host card grows with its description and with a
     * confirmation row, a forward row grows when an error line appears, and
     * any row can wrap taller on a narrow panel. A hardcoded `5 * 64px` would
     * show four and a half rows on one row shape and only three on another.
     * We sum the first LIST_CAP rows plus the flex gap, then pin that as the
     * max height — the exact boundary where the 6th row starts to scroll.
     *
     * Re-measure is driven by the rows themselves (not the box): a width
     * change reflows the rows, their heights change, and the observer fires.
     * Observing the box instead would feed back into itself, since we are the
     * ones setting its height.
     */
    /**
     * A timestamp as a clock time, for the audit table.
     *
     * The date is dropped on purpose: the table only ever holds rows from the
     * retention window (hours to days), and "14:32" is what a reader scans for.
     * The date is part of the stamp, not a separate column: the kept ring can
     * reach back across days, and `11:21:44` on its own makes yesterday's row
     * look like this morning's. Local time, because the reader is the person at
     * this machine.
     *
     * @param {number} at - epoch ms.
     * @returns {string} `YYYY-MM-DD HH:MM:SS`, or an empty string for an invalid
     *   value.
     */
    function formatAuditTime (at) {
      if (!Number.isFinite(at)) return ''
      const date = new Date(at)
      const pad = (value) => String(value).padStart(2, '0')
      const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
      return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function CappedList ({ className, children, cap = LIST_CAP }) {
      const ref = React.useRef(null)
      const [capHeight, setCapHeight] = React.useState(null)
      const rows = React.Children.toArray(children)

      useLayoutEffect(() => {
        const el = ref.current
        if (el === null || typeof ResizeObserver === 'undefined') return undefined
        const measure = () => {
          const items = Array.from(el.children)
          if (items.length <= cap) {
            setCapHeight(null)
            return
          }
          const style = window.getComputedStyle(el)
          const gap = Number.parseFloat(style.rowGap || style.gap || '0') || 0
          let height = gap * (cap - 1)
          for (const item of items.slice(0, cap)) height += item.getBoundingClientRect().height
          // +1 rounds the fractional pixels up rather than down: a sub-pixel
          // short cap would clip the fifth row and show a scrollbar early.
          setCapHeight(Math.ceil(height) + 1)
        }
        measure()
        const observer = new ResizeObserver(measure)
        for (const item of Array.from(el.children)) observer.observe(item)
        return () => observer.disconnect()
      }, [rows.length, cap])

      return jsx('div', {
        ref,
        className: capHeight === null ? `sshwsp-cap ${className}` : `sshwsp-cap sshwsp-cap-scroll ${className}`,
        style: capHeight === null ? undefined : { maxHeight: `${capHeight}px` },
        children: rows,
      })
    }

    /**
     * Summarise one host's self-check rows.
     *
     * Split out as a pure function so it can be EXECUTED by the suite rather
     * than grepped for: the interesting cases are the ones a screenshot never
     * shows — no rows at all (a card that must say "not probed" instead of
     * rendering nothing), and rows whose `missing` list disagrees with them
     * (which is exactly the state the panel used to get stuck in after a page
     * switch: it kept the count and lost the names).
     *
     * @param {string[]} [missing] - the server's own absent list, used when rows are absent.
     */
    function selfCheckSummary (rows, missing) {
      const list = Array.isArray(rows) ? rows : []
      const absent = list.filter(row => row.state === 'absent').map(row => row.tool)
      const unknown = list.filter(row => row.state !== 'present' && row.state !== 'absent').map(row => row.tool)
      // A host whose rows have not arrived yet still knows how many are missing:
      // the count travels in `/status` on its own. Reporting the count without
      // the names is the honest intermediate state, and naming them is what the
      // expanded view is for.
      const absentCount = list.length === 0 && Array.isArray(missing) ? missing.length : absent.length
      return {
        absent,
        unknown,
        present: list.filter(row => row.state === 'present').length,
        total: list.length,
        absentCount,
      }
    }

    /**
     * Render one host's self-check rows.
     *
     * Present rows are collapsed into a count: a report that lists seven
     * installed tools buries the two that are missing, and the missing ones are
     * the entire reason the report exists. Unknown rows stay visible (they are
     * not "fine", they are "not known"), but they carry no install hint — the
     * hint belongs to a fact, not to an absence of one.
     */
    function SelfCheckList ({ rows, t }) {
      if (!Array.isArray(rows) || rows.length === 0) return null
      const present = rows.filter(row => row.state === 'present')
      const rest = rows.filter(row => row.state !== 'present')
      return jsxs('div', { className: 'sshwsp-check-list', children: [
        jsx('div', { className: 'sshwsp-entry-meta', children: `${present.length}/${rows.length} ${t('check.present')}` }),
        rest.map((row) => jsxs('div', {
          key: row.tool,
          className: `sshwsp-check-row sshwsp-check-${row.state}`,
          children: [
            jsx('span', { className: 'sshwsp-check-tool', children: row.tool }),
            jsx('span', {
              className: `sshwsp-status ${row.state === 'absent' ? 'sshwsp-status-warn' : 'sshwsp-status-off'}`,
              children: row.state === 'absent' ? t('check.absent') : t('check.unknown'),
            }),
            jsx('span', { className: 'sshwsp-entry-meta', children: row.detail ?? '' }),
            row.install !== undefined && jsx('span', { className: 'sshwsp-entry-meta', children: `${t('check.install')}${row.install}` }),
          ],
        })),
      ]})
    }

    // ---- Panel tabs --------------------------------------------------------
    //
    // The list and the remembered selection live at MODULE scope, not in the
    // component: the host unmounts the panel whenever the user goes back to the
    // conversation, so a component-local tab would snap back to the first tab
    // on every re-entry — including the entry a user-visible action triggered.
    // The reference console keeps its page tab in a module store for the same
    // reason.
    // Three tabs. Forwarding and the diagnostic report used to be tabs of their
    // own, which made the row wide and left each of those tabs with a single
    // section in it; they are now sections of "settings", together with the
    // file-reference settings they sit next to.
    // Three tabs, then four: forwarding and the diagnostic report used to be
    // tabs of their own, which made the row wide and left each of those tabs
    // with a single section in it; they are now sections of "settings". The
    // audit earned its own tab back because it is a LOG, not a setting: a user
    // opens it to read what happened, and burying a table inside settings (whose
    // other sections are switches) made it unreachable.
    const PANEL_TABS = ['hosts', 'workspaces', 'audit', 'settings']
    /** Copy key per tab, so the label list and the order stay one fact. */
    const PANEL_TAB_KEYS = {
      hosts: 'panel.tabHosts',
      workspaces: 'panel.tabWorkspaces',
      audit: 'panel.tabAudit',
      settings: 'panel.tabSettings',
    }
    /** The single element the tab buttons control. */
    const PANEL_TABPANEL_ID = 'sshwsp-panel-body'
    const panelTabIdOf = (id) => `sshwsp-tab-${id}`
    /** The selected tab, remembered across remounts. */
    let panelTabChoice = 'hosts'
    /**
     * The tone of one finding, for its badge.
     *
     * ONE rule, shared in spirit with `reportLineTone` in the dialogs chunk:
     * a finding the report marked WARN is a warning (yellow), only a finding
     * whose own text names something actually broken is red, and "could not be
     * judged" is the quiet one. The badge is not a second opinion about the
     * verdict — it is the same sentence in colour, so it must not be possible
     * for the badge and the report to describe one finding two ways.
     */
    function findingToneOf (finding) {
      const detail = String(finding?.detail ?? '')
      if (/\bfailed\b|NOT PINNED|could not be saved/u.test(detail)) return 'bad'
      return finding?.state === 'warn' ? 'warn' : 'unknown'
    }


    /**
     * The panel page.
     *
     * `ctx` is threaded explicitly from the apply-time container (see the
     * `main` slot registration) because the directory browser's batch download
     * asks the HOST's own folder chooser for a destination. The browser dialog
     * reads it only when a batch actually runs, but the identifier must exist
     * in this scope either way: a missing binding is a ReferenceError thrown
     * during render, which unmounts the whole slot and leaves a blank page —
     * exactly what "click 浏览目录 and the page goes white" looked like.
     */
    function RemoteWorkspacePanel ({ t, ctx }) {
      const [hosts, setHosts] = React.useState([])
      const [panelTab, setPanelTab] = React.useState(panelTabChoice)

      /**
       * Move to a tab: remember it, focus its button, and put the pane's top in
       * view.
       *
       * The focus is APG's "selection follows focus" for the arrow keys — the
       * key handler calls this, so the button that just became selected is also
       * the one holding focus. The scroll reset exists because switching tabs
       * halfway down a long section used to land halfway down the next one.
       */
      const selectPanelTab = (id) => {
        panelTabChoice = id
        setPanelTab(id)
        if (typeof document === 'undefined') return
        const button = document.getElementById(panelTabIdOf(id))
        if (button instanceof HTMLElement) button.focus()
        const pane = document.getElementById(PANEL_TABPANEL_ID)
        const scroller = pane instanceof Element ? pane.closest('.sshwsp') : null
        if (scroller instanceof HTMLElement) scroller.scrollTop = 0
      }

      /**
       * APG keyboard for the tab row: arrows wrap around, Home/End jump to the
       * ends, and only the selected tab sits in the Tab order (each button
       * writes its own `tabIndex`).
       */
      const handleTabKeys = (event) => {
        const current = Math.max(0, PANEL_TABS.indexOf(panelTab))
        const last = PANEL_TABS.length - 1
        const next = event.key === 'ArrowRight'
          ? (current === last ? 0 : current + 1)
          : event.key === 'ArrowLeft'
            ? (current === 0 ? last : current - 1)
            : event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? last
                : -1
        if (next < 0) return
        event.preventDefault()
        selectPanelTab(PANEL_TABS[next])
      }
      // What the listing could NOT show, kept apart from "nothing configured".
      //
      // The route has always returned `skipped` and `storeError`, and the tools
      // and the report render them; the panel did not, so an unreadable store
      // and an empty one produced the same sentence ("no SSH hosts configured")
      // — the one message a user cannot act on. Empty state is the absence of
      // both facts, not the absence of rows.
      const [listingGaps, setListingGaps] = React.useState({ skipped: [], storeError: undefined })
      // Whether the host list has EVER been read successfully. An empty list is a
      // legitimate answer (every host deleted, workspaces left behind) but so is a
      // failed fetch, and only the first one may be read as "these hosts are gone".
      const [hostListingLoaded, setHostListingLoaded] = React.useState(false)
      const [refreshError, setRefreshError] = React.useState(undefined)
      const [status, setStatus] = React.useState({ mounted: [], disabled: [], connections: [], forwards: [], forwardRows: [], forwardSettings: { autoStart: false }, passthrough: { scheme: 'local', remoteMissFallback: false, enabled: false } })
      const [importedAliases, setImportedAliases] = React.useState([])
      const [importOpen, setImportOpen] = React.useState(false)
      const [browserAlias, setBrowserAlias] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      // undefined = closed, null = create, a host row = edit that host.
      const [editorHost, setEditorHost] = React.useState(undefined)
      const [deletingAlias, setDeletingAlias] = React.useState(null)
      const [deleteErrors, setDeleteErrors] = React.useState({})
      // Whether this host build rendered the Files panel action bar at all.
      // A slot the host never declares is otherwise silent, so the panel says
      // so instead of letting the upload entry disappear without a reason.
      const transferActionsSlot = useTransferActionsSlot()
      const [forwardAlias, setForwardAlias] = React.useState('')
      const { added: addedHosts, selectable: forwardHosts } = sshHostChoices(hosts, importedAliases, status.connections ?? [])
      const selectedForwardAlias = forwardHosts.some(host => host.alias === forwardAlias) ? forwardAlias : ''
      const [forwardRemotePort, setForwardRemotePort] = React.useState('')
      const [forwardLocalPort, setForwardLocalPort] = React.useState('')
      const [forwardBusy, setForwardBusy] = React.useState(false)
      // Which saved row is mid-toggle, so only that row's button shows progress.
      const [forwardRowBusy, setForwardRowBusy] = React.useState(null)
      const [forwardDeleteId, setForwardDeleteId] = React.useState(null)
      // Advisory local-port verdict for the form, keyed by "host:port".
      const [portCheck, setPortCheck] = React.useState(null)
      // Which workspace row has an armed unmount confirmation. Arming is separate
      // state so the first click is reversible and cannot unload a workspace by
      // accident. Unmount itself takes no options — see handleUnmount.
      const [unmountConfirm, setUnmountConfirm] = React.useState(null)
      const [unmountBusy, setUnmountBusy] = React.useState(null)
      const [enableBusy, setEnableBusy] = React.useState(null)
      // Deleting is the destructive action, and it is the only place the two
      // questions are asked: whether the workspace goes, and whether its sessions
      // go with it. Both default to "yes" because that is what "delete" means,
      // and the confirm row shows the boxes before anything happens.
      const [discardConfirm, setDiscardConfirm] = React.useState(null)
      const [discardRecord, setDiscardRecord] = React.useState(true)
      const [discardSessions, setDiscardSessions] = React.useState(true)
      const [discardBusy, setDiscardBusy] = React.useState(null)
      // The scheme box is a draft, not a mirror of `status.passthrough.scheme`:
      // the panel refreshes on a timer, and a refresh landing mid-typing would
      // otherwise overwrite the half-typed name with the stored one. `null`
      // means "untouched, show the stored value"; the input clears it on every
      // keystroke and the save handler re-seeds it from the server's answer.
      const [passthroughScheme, setPassthroughScheme] = React.useState(null)
      const [passthroughBusy, setPassthroughBusy] = React.useState(false)
      const [fileViewBusy, setFileViewBusy] = React.useState(false)
      // true when /status says the running server predates this client: the
      // files on disk changed, the process did not.
      const [restartNeeded, setRestartNeeded] = React.useState(false)
      // What the box shows: the draft while there is one, the stored name
      // otherwise. Deriving it here rather than seeding state from `status`
      // keeps a timer refresh from resurrecting a name the user just erased.
      const passthroughSchemeValue = passthroughScheme ?? status.passthrough?.scheme ?? 'local'
      // Self-check: which alias is being probed, and the last report per alias.
      // Kept per alias rather than as one "last report" so switching hosts in
      // the panel does not silently show another host's verdicts.
      const [checkBusy, setCheckBusy] = React.useState(null)
      const [checkReports, setCheckReports] = React.useState({})
      /**
       * Which host's self-check card is expanded.
       *
       * Keyed by alias and kept here rather than inside the card, because
       * `CappedList` re-creates the rows on every poll (the panel refreshes on a
       * timer) — state living inside a row would collapse itself every few
       * seconds, which is a worse bug than the one this replaces.
       *
       * @type {[Record<string, boolean>, Function]}
       */
      const [expandedChecks, setExpandedChecks] = React.useState({})
      const [supportBusy, setSupportBusy] = React.useState(false)
      // null = the report dialog is closed; a string = its text is on screen.
      const [reportText, setReportText] = React.useState(null)
      // ---- the command audit tab
      //
      // Rows are fetched from their own route rather than carried on `/status`:
      // the status poll runs every couple of seconds and answers "how are
      // things", while this tab wants every retained row the moment it opens
      // (see the route's comment). They are kept here so switching tabs does not
      // refetch, and `auditWorkspace` filters them client-side.
      //
      // The filter is by WORKSPACE, as the prototype has it, and the column it
      // filters on is the one the row can answer honestly: `/status` ships each
      // remote workspace together with its `sessionIds`, so a row whose call
      // named a session resolves to that session's workspace. A row with no
      // session — a capability probe, the plugin asking a host what it can do —
      // has no workspace and shows a dash rather than a guess; it stays visible
      // under "all workspaces" and drops out of a narrowed view, which is the
      // truth (it does not belong to the workspace you asked about).
      const [auditRows, setAuditRows] = React.useState([])
      const [auditBusy, setAuditBusy] = React.useState(false)
      const [auditError, setAuditError] = React.useState(undefined)
      const [auditWorkspace, setAuditWorkspace] = React.useState('')
      // The retention box is a draft for the same reason the scheme box is: a
      // timer refresh must not overwrite a half-typed number.
      const [auditRetention, setAuditRetention] = React.useState(null)
      const [auditSaveBusy, setAuditSaveBusy] = React.useState(false)

      // ONE notice implementation for the panel and the tree/transfer code.
      // A string keeps the old call shape; an object can add a diagnostic
      // code, raw detail and a retry action. Nothing here holds React state:
      // the DOM node owns its own timer and is rewritten in place.
      const reportToast = (input, kind) => notifyUser(input, kind)

      const refresh = React.useCallback(async () => {
        setLoading(true)
        try {
          const [hostsData, statusData] = await Promise.all([
            fetchJson(API.hosts),
            fetchJson(API.status),
          ])
          setHosts(hostsData.hosts ?? [])
          setImportedAliases(hostsData.importedAliases ?? [])
          setListingGaps({ skipped: hostsData.skipped ?? [], storeError: hostsData.storeError })
          setHostListingLoaded(true)
          setStatus(statusData)
          // The click bridge caches this and decides synchronously; a poll is
          // also how a value changed in another tab (or by hand in the store)
          // reaches this page without a reload.
          applyPreferences(statusData?.preferences)
          setRestartNeeded(noteServerCompatibility(statusData) === true)
          syncRemoteWorkspaceMarks(statusData.workspaces, statusData.disabled, statusData.disabledHosts)
          setRefreshError(undefined)
        } catch (err) {
          setRefreshError(err instanceof Error ? err.message : String(err))
        } finally { setLoading(false) }
      }, [])

      React.useEffect(() => { refresh() }, [refresh])

      // The audit tab reads on open (and only on open): the route is not on the
      // poll, so something has to ask, and asking once per visit is why it is a
      // separate route in the first place.
      React.useEffect(() => {
        if (panelTab !== 'audit') return
        if (auditRows.length > 0) return
        void loadAudit()
      }, [panelTab])

      /**
       * Run the self-check for one host.
       *
       * Reports into `checkReports` rather than into `status`, because a
       * self-check is a deliberate, expensive action (it opens a connection and
       * runs a command) while `status` is refreshed on a timer. Mixing them
       * would mean a refresh either overwrites the report or re-probes a host
       * on every tick.
       *
       * The report is then MERGED into the rendered list, so a host that has
       * a fresh report shows it and a host that has only the cached probe still
       * shows what the server knows.
       */
      const selfCheckAction = async (alias) => {
        if (typeof alias !== 'string' || alias === '') return null
        setCheckBusy(alias)
        try {
          const report = await fetchJson(`${API.selfCheck}?alias=${encodeURIComponent(alias)}`)
          setCheckReports((prev) => ({ ...prev, [alias]: report }))
          await refresh()
          return { kind: 'ok', text: t('check.done') }
        } catch (err) {
          return toastError(t('check.fail'), err, 'SSHWSP-E-SELF-CHECK', () => selfCheckAction(alias))
        } finally {
          setCheckBusy(null)
        }
      }

      /**
       * Run the self-check and report the outcome.
       *
       * A success is already visible in the report card, so the direct path
       * does not raise a toast. A failure does, and it can replay the probe
       * from the same node; the replay's success is shown because the user
       * pressed a button and needs to see that it worked.
       */
      const runSelfCheck = async (alias) => {
        const result = await selfCheckAction(alias)
        if (result !== null && result.kind === 'err') reportToast(result)
      }

      /**
       * Copy the report that is already on screen.
       *
       * The dialog's own button, and the panel's only copy path. It copies the
       * string the dialog is showing rather than re-fetching: the user is
       * looking at one particular report, and a second request could return a
       * different one (another host connected, a command finished) — the text
       * on screen and the text on the clipboard have to be the same text.
       *
       * Resolves to whether the clipboard write actually happened, so the
       * dialog can fall back to selecting the text for a manual copy.
       * `navigator.clipboard` needs a secure context, which a loopback GUI
       * normally has; a rejection (permission denied, non-secure context) is
       * reported as `false` rather than thrown, because the caller decides what
       * to show.
       */
      const copyOpenReport = async () => {
        if (reportText === null) return false
        if (navigator.clipboard?.writeText === undefined) {
          reportToast(toastError(t('support.noClipboard'), 'navigator.clipboard.writeText is unavailable', 'SSHWSP-E-CLIPBOARD'))
          return false
        }
        try {
          await navigator.clipboard.writeText(reportText)
          reportToast({ kind: 'ok', text: t('support.copied') })
          return true
        } catch (err) {
          reportToast(toastError(t('support.noClipboard'), err, 'SSHWSP-E-CLIPBOARD'))
          return false
        }
      }

      /**
       * Show the diagnostic report inside the panel.
       *
       * The report is served as `text/plain` at its own URL, and the obvious
       * implementation — an `<a target="_blank">` on that URL — is the one that
       * does not work in the Desktop app. There the document origin is
       * `dsh-app://app/`, so a relative `href` resolves against that scheme
       * instead of the Host's HTTP address; the window's open handler only
       * admits `http:`/`https:` and denies everything else, so the click does
       * nothing at all. Even when the scheme were admitted, the system browser
       * it would be handed to carries no Host session and answers 401.
       *
       * Fetching the same bytes and rendering them in a dialog sidesteps both:
       * one request, through the panel's own credentials, and the text lands
       * where the user can select it.
       */
      const supportBundleAction = async () => {
        setSupportBusy(true)
        setReportText(null)
        try {
          const text = await fetchReportText()
          setReportText(text)
          return { kind: 'ok', text: t('support.opened') }
        } catch (err) {
          return toastError(t('support.fail'), err, 'SSHWSP-E-SUPPORT-BUNDLE', () => supportBundleAction())
        } finally {
          setSupportBusy(false)
        }
      }

      /**
       * Open the report; a failure can be replayed from the toast.
       */
      const openSupportBundle = async () => {
        const result = await supportBundleAction()
        if (result.kind === 'err') reportToast(result)
      }

      const handleDelete = async (host) => {
        const { alias } = host
        const editable = host.source === 'store'
        setDeletingAlias(alias)
        setDeleteErrors((prev) => {
          const next = { ...prev }
          delete next[alias]
          return next
        })
        try {
          const result = await fetchJson(editable ? API.hostDelete : API.hostImport, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(editable ? { alias } : { alias, imported: false }),
          })
          if (result.ok === false) throw new Error(result.error ?? t('hosts.deleteFail'))
          if (!editable) setImportedAliases(previous => previous.filter(value => value !== alias))
          await refresh()
          return true
        } catch (err) {
          setDeleteErrors((prev) => ({ ...prev, [alias]: err.message }))
          return false
        } finally {
          setDeletingAlias(null)
        }
      }

      const handleForgetKey = async (alias) => {
        try {
          const result = await fetchJson(API.hostForgetKey, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ alias }),
          })
          if (!result.ok) {
            // No retry: forgetting a key changes the trust anchor, and a
            // replay after a partial failure would be a policy change, not a
            // repeat of a safe read.
            reportToast(toastError(t('hosts.forgetKeyFail'), result.error, 'SSHWSP-E-HOST-KEY-FORGET'))
          } else {
            reportToast({ kind: 'ok', text: t('hosts.forgetKeyOk') })
            // The pooled connection was dropped server-side; refresh so the
            // connection rows stop claiming it is still up.
            await refresh()
          }
        } catch (err) {
          reportToast(toastError(t('hosts.forgetKeyFail'), err, 'SSHWSP-E-HOST-KEY-FORGET'))
        }
      }

      const disconnectAction = async (alias) => {
        try {
          const result = await fetchJson(API.hostDisconnect, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ alias }),
          })
          if (!result.ok) {
            return toastError(t('hosts.disconnectFail'), result.error, 'SSHWSP-E-HOST-DISCONNECT', () => disconnectAction(alias))
          }
          // Report the tunnels too: they went away because the user asked for
          // it, and saying so is what keeps this from looking like the failure
          // the panel would otherwise show for a dropped connection.
          const closedForwards = Number(result.closedForwards ?? 0)
          // The connection is gone server-side; refresh so the indicator follows.
          await refresh()
          // `disconnected: false` means the switch was only an intent (nothing
          // was live to close); saying "已断开连接" there would describe a
          // connection the user never had.
          const stoppedIntent = result.disconnected !== true
          return {
            kind: 'ok',
            text: stoppedIntent
              ? t('hosts.autoConnectStopped')
              : closedForwards > 0
                ? t('hosts.disconnectOkForwards').replace('{n}', String(closedForwards))
                : t('hosts.disconnectOk'),
          }
        } catch (err) {
          return toastError(t('hosts.disconnectFail'), err, 'SSHWSP-E-HOST-DISCONNECT', () => disconnectAction(alias))
        }
      }

      const handleDisconnect = async (alias) => {
        reportToast(await disconnectAction(alias))
      }

      /**
       * Skip the backoff and try now.
       *
       * Reports the real error rather than a hopeful "retrying": the background
       * loop already prints its own progress on the card, so a manual attempt
       * that failed must not look like it worked.
       */
      const reconnectAction = async (alias, retry) => {
        const failure = t(retry ? 'connections.retryFail' : 'hosts.connectFail')
        const replay = () => reconnectAction(alias, retry)
        try {
          // Legacy disabled hosts need explicit re-enabling on a user dial.
          if (hosts.some(host => host.alias === alias && host.enabled === false)) {
            const enabled = await fetchJson(API.hostToggle, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ alias, enabled: true }),
            })
            if (!enabled.ok) return toastError(failure, enabled.error, 'SSHWSP-E-HOST-POWER', replay)
          }
          const result = await fetchJson(API.hostReconnect, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ alias }),
          })
          if (!result.ok) return toastError(failure, result.error, 'SSHWSP-E-HOST-RECONNECT', replay)
          return { kind: 'ok', text: t(retry ? 'connections.retryOk' : 'connections.connected') }
        } catch (err) {
          return toastError(failure, err, 'SSHWSP-E-HOST-RECONNECT', replay)
        } finally {
          await refresh()
        }
      }

      const handleReconnect = async (alias, retry) => {
        reportToast(await reconnectAction(alias, retry))
      }

      /**
       * Unload one workspace — the reversible half, and the only one that asks
       * nothing.
       *
       * Two steps, but no choices: unmount ALWAYS keeps the record and the
       * sessions, so the sidebar group stays populated and "Enable" is the way
       * back. Every destructive decision lives in the same row's "Delete", which
       * is where the answer actually changes what happens — asking the same
       * question in two places is how the two answers end up disagreeing.
       */
      const handleUnmount = async (workspacePath) => {
        setUnmountBusy(workspacePath)
        try {
          const result = await fetchJson(API.unmount, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ workspacePath, mode: 'detach' }),
          })
          if (!result.ok) {
            // No retry: unmount can partially succeed (the workspace may be
            // detached while session archiving failed), so replaying it is not
            // a safe repeat of one action.
            reportToast(toastError(t('mounted.detachFail'), result.error, 'SSHWSP-E-UNMOUNT'))
          } else {
            reportToast({ kind: 'ok', text: t('mounted.detachOkKeep') })
          }
          setUnmountConfirm(null)
          await refresh()
        } catch (err) {
          reportToast(toastError(t('mounted.detachFail'), err, 'SSHWSP-E-UNMOUNT'))
        } finally {
          setUnmountBusy(null)
        }
      }

      /** Mount a detached workspace again and unarchive its sessions. */
      const enableAction = async (workspacePath) => {
        setEnableBusy(workspacePath)
        try {
          const result = await fetchJson(API.enable, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ workspacePath, unarchiveSessions: true }),
          })
          if (!result.ok) {
            return toastError(t('detached.enableFail'), result.error, 'SSHWSP-E-ENABLE', () => enableAction(workspacePath))
          }
          return { kind: 'ok', text: t('detached.enableOk').replace('{path}', workspacePath) }
        } catch (err) {
          return toastError(t('detached.enableFail'), err, 'SSHWSP-E-ENABLE', () => enableAction(workspacePath))
        } finally {
          setEnableBusy(null)
          await refresh()
        }
      }

      /** Mount a detached workspace again and unarchive its sessions. */
      const handleEnable = async (workspacePath) => {
        reportToast(await enableAction(workspacePath))
      }

      /**
       * Delete a workspace, asking the two questions separately.
       *
       * `record` decides whether the workspace itself goes (deregister) or stays
       * detached (detach); `sessions` decides whether its sessions are taken out
       * of every list. They are independent on purpose: wanting the group gone
       * but the sessions kept is a real answer, and so is the reverse — keeping a
       * workspace that can be re-enabled while clearing its sessions out of the
       * way.
       *
       * "Delete sessions" is ARCHIVE, and the checkbox says so on hover: the
       * sessions leave every grouping surface, their files stay on disk. DSH
       * exposes no session-delete API, and this plugin will not reach around the
       * service layer to unlink logs, so the UI must not promise a deletion it
       * cannot perform.
       *
       * Two steps, and no retry on failure: the request can partially succeed
       * (the record deleted while archiving failed), so a blind replay is not a
       * safe repeat of one action.
       */
      const discardAction = async (workspacePath, record, sessions) => {
        setDiscardBusy(workspacePath)
        try {
          const result = await fetchJson(API.unmount, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              workspacePath,
              mode: record === true ? 'deregister' : 'detach',
              archiveSessions: sessions === true,
            }),
          })
          if (!result.ok) {
            return toastError(t('workspace.deleteFail'), result.error, 'SSHWSP-E-DISCARD')
          }
          if (sessions === true && (result.archiveFailed ?? []).length > 0) {
            // The record's fate is already settled either way; naming the
            // sessions that did not archive is what keeps this from reading as
            // a clean success.
            return toastError(t('mounted.detachPartial'), result.archiveFailed, 'SSHWSP-E-DISCARD-ARCHIVE')
          }
          const archived = String((result.archived ?? []).length)
          return {
            kind: 'ok',
            text: record === true && sessions === true
              ? t('workspace.deleteOk').replace('{n}', archived)
              : record === true
                ? t('workspace.deleteOkKeepSessions')
                : t('workspace.deleteArchiveOnly').replace('{n}', archived),
          }
        } catch (err) {
          return toastError(t('workspace.deleteFail'), err, 'SSHWSP-E-DISCARD')
        } finally {
          setDiscardBusy(null)
          setDiscardConfirm(null)
          await refresh()
        }
      }

      const handleDiscard = async (workspacePath, record, sessions) => {
        reportToast(await discardAction(workspacePath, record, sessions))
      }

      const handleForward = async () => {
        if (forwardBusy || selectedForwardAlias === '') return
        const remotePort = Number.parseInt(forwardRemotePort.trim(), 10)
        const localPortText = forwardLocalPort.trim()
        const localPort = localPortText === '' ? remotePort : Number.parseInt(localPortText, 10)
        const validPort = (value) => Number.isInteger(value) && value >= 1 && value <= 65535
        if (!validPort(remotePort) || !validPort(localPort)) {
          reportToast(toastError(t('editor.badPort'), `remotePort=${forwardRemotePort.trim()} localPort=${localPortText}`, 'SSHWSP-E-BAD-PORT'))
          return
        }
        setForwardBusy(true)
        try {
          // A saved mapping pins its local port, so the form always sends one
          // (defaulting to the remote port) rather than asking for an ephemeral
          // port the store could not describe.
          const result = await fetchJson(API.forwardSave, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ alias: selectedForwardAlias, remotePort, localPort }),
          })
          if (!result.ok) {
            reportToast(toastError(t('forwards.fail'), result.error, 'SSHWSP-E-FORWARD-SAVE'))
          } else {
            setForwardRemotePort('')
            setForwardLocalPort('')
            if (result.error !== undefined) reportToast(toastError(t('forwards.fail'), result.error, 'SSHWSP-E-FORWARD-SAVE'))
          }
          await refresh()
        } catch (err) {
          reportToast(toastError(t('forwards.fail'), err, 'SSHWSP-E-FORWARD-SAVE'))
        } finally {
          setForwardBusy(false)
          setPortCheck(null)
        }
      }

      /**
       * Check the local port the form would bind, before the user commits.
       *
       * Runs on blur rather than on every keystroke: a probe binds a real
       * listener, and doing that per character would both spam the OS and race
       * the user's typing. The verdict is advisory — the save path probes again
       * and the bind itself stays authoritative.
       */
      const checkForwardPort = async () => {
        const remotePort = Number.parseInt(forwardRemotePort.trim(), 10)
        const localPortText = forwardLocalPort.trim()
        const localPort = localPortText === '' ? remotePort : Number.parseInt(localPortText, 10)
        if (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535) { setPortCheck(null); return }
        const key = `127.0.0.1:${localPort}`
        setPortCheck({ key, state: 'checking' })
        try {
          const url = `${API.forwardProbe}?localHost=127.0.0.1&localPort=${localPort}`
          const result = await fetchJson(url)
          setPortCheck({ key, state: result.available === true ? 'free' : 'busy', code: result.code })
        } catch {
          // A probe that cannot run must not block the form: the save path is
          // the authority, and a failed probe says nothing about the port.
          setPortCheck(null)
        }
      }

      const handleForwardToggle = async (row) => {
        setForwardRowBusy(row.id)
        try {
          const result = await fetchJson(API.forwardToggle, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            // The requested state comes from the runtime fact, not from the
            // stored intent: a row whose intent is on but whose tunnel died is
            // still showing "turn on".
            body: JSON.stringify({ id: row.id, enabled: row.live !== true }),
          })
          if (!result.ok) {
            reportToast(toastError(t('forwards.fail'), result.error, 'SSHWSP-E-FORWARD-TOGGLE'))
          }
          await refresh()
        } catch (err) {
          reportToast(toastError(t('forwards.fail'), err, 'SSHWSP-E-FORWARD-TOGGLE'))
        } finally {
          setForwardRowBusy(null)
        }
      }

      const handleForwardRemember = async (id) => {
        setForwardRowBusy(id)
        try {
          const result = await fetchJson(API.forwardRemember, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          if (!result.ok) reportToast(toastError(t('forwards.fail'), result.error, 'SSHWSP-E-FORWARD-REMEMBER'))
          await refresh()
        } catch (err) {
          reportToast(toastError(t('forwards.fail'), err, 'SSHWSP-E-FORWARD-REMEMBER'))
        } finally {
          setForwardRowBusy(null)
        }
      }

      const handleForwardDelete = async (id) => {
        setForwardRowBusy(id)
        try {
          const result = await fetchJson(API.forwardDelete, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          if (result?.ok === false) {
            reportToast(toastError(t('forwards.fail'), result.error, 'SSHWSP-E-FORWARD-DELETE'))
            return
          }
          setForwardDeleteId(null)
          await refresh()
        } catch (err) {
          reportToast(toastError(t('forwards.fail'), err, 'SSHWSP-E-FORWARD-DELETE'))
        } finally {
          setForwardRowBusy(null)
        }
      }

      /** Persist the auto-start preference. Optimistic, rolled back on failure. */
      const handleAutoStart = async (next) => {
        setStatus((prev) => ({ ...prev, forwardSettings: { ...(prev.forwardSettings ?? {}), autoStart: next } }))
        try {
          const result = await fetchJson(API.forwardSettings, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ autoStart: next }),
          })
          if (!result.ok) {
            setStatus((prev) => ({ ...prev, forwardSettings: { ...(prev.forwardSettings ?? {}), autoStart: !next } }))
            reportToast(toastError(t('forwards.autoStartFail'), result.error, 'SSHWSP-E-AUTOSTART'))
          }
        } catch (err) {
          setStatus((prev) => ({ ...prev, forwardSettings: { ...(prev.forwardSettings ?? {}), autoStart: !next } }))
          reportToast(toastError(t('forwards.autoStartFail'), err, 'SSHWSP-E-AUTOSTART'))
        }
      }

      /**
       * Persist one local-passthrough setting.
       *
       * Not optimistic, unlike the auto-start box: the server validates the
       * scheme name and is the only writer of the live matcher, so echoing the
       * requested value first would briefly show a scheme the filesystem seams
       * are not using. The answer carries the stored settings, which is what
       * the panel then renders.
       */
      const savePassthrough = async (patch, failureKey, code) => {
        setPassthroughBusy(true)
        try {
          const result = await fetchJson(API.passthroughSettings, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
          })
          if (!result.ok) {
            reportToast(toastError(t(failureKey), result.error, code))
            return
          }
          if (result.settings !== undefined) {
            // A save is what confirms the degraded value, so the stale warning
            // goes with it. The next status poll would clear it too, but until
            // then the panel would keep telling the user to do the thing they
            // just did.
            setStatus((prev) => ({
              ...prev,
              passthrough: {
                ...(prev.passthrough ?? {}),
                ...result.settings,
                ...(patch.scheme === undefined ? {} : { schemeWarning: null }),
              },
            }))
            if (typeof result.settings.scheme === 'string') setPassthroughScheme(result.settings.scheme)
          }
          if (patch.scheme !== undefined) reportToast({ kind: 'ok', text: t('passthrough.schemeSaved').replace('{scheme}', result.settings?.scheme ?? patch.scheme) })
        } catch (err) {
          reportToast(toastError(t(failureKey), err, code))
        } finally {
          setPassthroughBusy(false)
        }
      }

      /**
       * Persist one viewing preference.
       *
       * Not optimistic, unlike the auto-start box: the server normalizes the
       * value (and rejects an unknown one), and the answer is the shape both
       * this panel and the click bridge then run with. Echoing the click first
       * would let the panel show "conversation" while the bridge still holds
       * "sidebar", which is a state the user cannot see or undo.
       */
      const saveFileViewPreference = async (patch) => {
        setFileViewBusy(true)
        try {
          const result = await fetchJson(API.preferences, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
          })
          if (result?.ok === false) {
            reportToast(toastError(t('fileview.saveFail'), result.error, 'SSHWSP-E-FILEVIEW'))
            return
          }
          if (result?.preferences !== undefined) {
            setStatus((prev) => ({ ...prev, preferences: result.preferences }))
            applyPreferences(result.preferences)
          }
        } catch (err) {
          reportToast(toastError(t('fileview.saveFail'), err, 'SSHWSP-E-FILEVIEW'))
        } finally {
          setFileViewBusy(false)
        }
      }

      /**
       * Read the whole command audit.
       *
       * Called when the tab opens, when the user asks to reload, and after a
       * retention change (which can drop rows). A failed read is shown in the
       * tab rather than swallowed: an empty table and an unreadable log look
       * identical, and only one of them is normal.
       */
      const loadAudit = async () => {
        setAuditBusy(true)
        setAuditError(undefined)
        try {
          const payload = await fetchJson(API.audit)
          setAuditRows(Array.isArray(payload?.entries) ? payload.entries : [])
        } catch (err) {
          setAuditError(String(err?.message ?? err))
        } finally {
          setAuditBusy(false)
        }
      }

      /**
       * Put one audited command back on the clipboard so it can be re-run.
       *
       * Same contract as the row menu's path copy: a silent no-op is worse than
       * no button, because the user pastes whatever was on the clipboard
       * before and believes it is the command they clicked. The clipboard needs
       * a secure context and can be refused by permission, so a rejection is
       * reported rather than swallowed.
       */
      const copyAuditCommand = async (command) => {
        if (navigator.clipboard?.writeText === undefined) {
          reportToast(toastError(t('audit.copyFailed'), 'navigator.clipboard.writeText is unavailable', 'SSHWSP-E-CLIPBOARD'))
          return
        }
        try {
          await navigator.clipboard.writeText(command)
          reportToast({ kind: 'ok', text: t('audit.copied') })
        } catch (err) {
          reportToast(toastError(t('audit.copyFailed'), err, 'SSHWSP-E-CLIPBOARD'))
        }
      }

      /**
       * Save the retention, then reload: the server trims the ring immediately,
       * so the table must show the trimmed rows rather than the old ones.
       */
      const saveAuditRetention = async () => {
        const retention = Number.parseInt(String(auditRetention ?? '').trim(), 10)
        if (!Number.isInteger(retention)) return
        // Committing on blur means the same value is offered twice (Enter, then
        // the blur that follows it). The server's current value is the answer to
        // "is there anything to save?", so an unchanged number costs nothing.
        if (retention === status.audit?.retention) {
          setAuditRetention(retention)
          return
        }
        setAuditSaveBusy(true)
        try {
          const result = await fetchJson(API.auditSettings, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ retention }),
          })
          if (result?.ok === false) {
            reportToast(toastError(t('audit.saveFail'), result.error, 'SSHWSP-E-AUDIT'))
            return
          }
          // The server's answer is the truth (it clamps to its bounds), so the
          // box is re-seeded from it instead of keeping the typed value.
          if (Number.isInteger(result?.retention)) setAuditRetention(result.retention)
          await loadAudit()
        } catch (err) {
          reportToast(toastError(t('audit.saveFail'), err, 'SSHWSP-E-AUDIT'))
        } finally {
          setAuditSaveBusy(false)
        }
      }

      /**
       * Save the scheme box.
       *
       * The name is lowercased before it is validated, exactly as the host
       * does, so typing "Local" is accepted rather than bounced with a rule
       * the user cannot see being applied.
       *
       * The rules themselves come from the server (`status.passthrough
       * .schemeRules`), which publishes them from the same tables
       * `schemeRefusal` enforces. This bundle deliberately carries NO copy of
       * the syntax, the minimum length or the reserved list: a copy can
       * disagree with what the server accepts, and then the panel either
       * refuses a name the host would take or promises one it would refuse. The
       * check is still done here so "that is not a name" is answered without a
       * round trip; when the status reply predates the rules (an older server)
       * only the empty case is caught locally and the server's own refusal
       * text is the answer for everything else.
       */
      const savePassthroughScheme = async () => {
        const requested = String(passthroughSchemeValue).trim().toLowerCase()
        const rules = status.passthrough?.schemeRules
        if (requested === '') {
          reportToast(toastError(t('passthrough.schemeInvalid'), requested, 'SSHWSP-E-PASSTHROUGH-SCHEME'))
          return
        }
        // Same order as `schemeRefusal`: syntax, then length, then the reserved
        // list — so the toast names the rule the server would have named.
        if (typeof rules?.pattern === 'string' && rules.pattern !== '') {
          let syntaxOk = true
          try { syntaxOk = new RegExp(rules.pattern, 'u').test(requested) } catch { syntaxOk = true }
          if (!syntaxOk) {
            reportToast(toastError(t('passthrough.schemeInvalid'), requested, 'SSHWSP-E-PASSTHROUGH-SCHEME'))
            return
          }
        }
        if (rules !== undefined && requested.length < (rules.minLength ?? 3)) {
          reportToast(toastError(t('passthrough.schemeTooShort'), requested, 'SSHWSP-E-PASSTHROUGH-SCHEME'))
          return
        }
        const taken = (rules?.reserved ?? []).find(entry => entry?.name === requested)
        if (taken !== undefined) {
          reportToast(toastError(
            t('passthrough.schemeReserved')
              .replace('{scheme}', requested)
              .replace('{reason}', String(taken.reason ?? '')),
            requested,
            'SSHWSP-E-PASSTHROUGH-SCHEME',
          ))
          return
        }
        await savePassthrough({ scheme: requested }, 'passthrough.schemeFail', 'SSHWSP-E-PASSTHROUGH-SCHEME')
      }

      const handleUnforward = async (id) => {
        try {
          const result = await fetchJson(API.unforward, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          if (result?.ok === false) {
            reportToast(toastError(t('forwards.fail'), result.error, 'SSHWSP-E-FORWARD-CLOSE'))
            return
          }
          refresh()
        } catch (err) {
          reportToast(toastError(t('forwards.fail'), err, 'SSHWSP-E-FORWARD-CLOSE'))
        }
      }

      /**
       * Save the remote-miss fallback box.
       *
       * Same non-optimistic path as the scheme: the flag is read by the live
       * matcher on every remote read, so the panel shows what the host applied
       * rather than what was clicked.
       */
      const savePassthroughFallback = async (next) => {
        await savePassthrough({ remoteMissFallback: next }, 'passthrough.fallbackFail', 'SSHWSP-E-PASSTHROUGH-FALLBACK')
      }

      // Merge the background-retry rows onto the connection rows. A host that
      // dropped out of the pool entirely still has a retry entry, so keying off
      // `connections` alone would hide exactly the host the user needs to see.
      const connMap = new Map()
      for (const c of status.connections ?? []) connMap.set(c.alias, { ...c })
      const autoConnectSet = new Set(status.autoConnect ?? [])
      const connectingSet = new Set(status.connecting ?? [])
      const failureMap = new Map()
      for (const row of status.failures ?? []) {
        if (typeof row?.alias === 'string' && typeof row.error === 'string') failureMap.set(row.alias, row.error)
      }
      for (const retry of status.reconnecting ?? []) {
        connMap.set(retry.alias, { ...connMap.get(retry.alias), retry })
      }

      // Which workspace rows can no longer reach their host: the host list is
      // what the mount dialog offers, so an alias missing from it is gone, not
      // merely disconnected. Guarded on a complete listing — see missingHostOf.
      const knownAliases = new Set(hosts.map(host => host.alias))
      // Hosts switched off from their card. Their workspaces stay mounted — the
      // record is untouched, and unmounting is a different decision the user has
      // not made — but nothing under them can be reached until the switch is
      // back, so the row dims and the chip says which switch to look for.
      const offHosts = new Set(hosts.filter(host => host.enabled === false).map(host => host.alias))
      const hostListingComplete = hostListingLoaded && listingGaps.storeError === undefined && (listingGaps.skipped ?? []).length === 0

      // The panel refreshes on user action, and that alone left the dot stale:
      // a command that timed out — or a connection that dropped — changed
      // nothing on screen until the user switched tabs. Poll while the panel is
      // on screen: every 10 s for the dot, every 5 s while a retry countdown is
      // moving so "in 12s" does not sit frozen. A hidden tab does no work at
      // all — polling a failing host in the background is pure noise, and the
      // first visible tick catches up.
      const retrying = (status.reconnecting ?? []).length > 0 || (status.connecting ?? []).length > 0
      React.useEffect(() => {
        const timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden === true) return
          refresh()
        }, retrying ? 5000 : 10_000)
        return () => clearInterval(timer)
      }, [retrying, refresh])

      // The server's verdict for the report section: `state` plus one row per
      // finding. Derived from the same fields `/support-bundle` prints, so the
      // dot and the paste cannot disagree — which is why it is computed on the
      // server and shipped here rather than re-derived in the browser.
      const diagnosis = status.diagnosis ?? { version: 0, state: 'unknown', warn: 0, unknown: 0, findings: [] }

      // The self-check list the panel renders: the server's cached probe for
      // each host, overlaid with any report this panel fetched on demand. The
      // overlay is per alias, so a fresh report for one host never replaces
      // another host's cached verdicts.
      // The rows come from `/status` FIRST, and that ordering is the whole bug
      // fix: `checkReports` is React state, so it dies with the panel. Switching
      // to another page and back left this list holding only `missing` (which
      // travels in `/status`) and no `rows` at all — the card kept saying
      // "2 missing" and could not name a single one. `/status` re-derives the
      // same rows from the server's probe cache on every poll, so it is both
      // the durable source and an equally fresh one; a report fetched here by
      // pressing Self-check wins when it exists, because it may be newer than
      // the last poll.
      // Empty while the section is gated off, so a hidden section does no merge
      // work on a list that arrives on every poll — and still an array, so
      // nothing that reads it has to know about the flag.
      const selfCheckRows = !SHOW_SELF_CHECK_SECTION ? []
        : ((status.selfCheck ?? []).length > 0
        ? (status.selfCheck ?? []).map((check) => ({
            alias: check.alias,
            missing: check.missing ?? [],
            rows: checkReports[check.alias]?.rows ?? check.rows ?? [],
          }))
        : Object.entries(checkReports).map(([alias, report]) => ({
            alias,
            missing: report.missing ?? [],
            rows: report.rows ?? [],
          })))

      // One array per tab. A tab owns SEVERAL sections — workspaces is mounted +
      // detached, diagnostics is self-check + recent commands + the report — and
      // only the active pane renders. That is the point of the tabs: nine
      // sections used to be one long scroll, so "where is the forward form"
      // depended on remembering how far down it was.
      const connections = [
        ...addedHosts,
        ...importedAliases.filter(alias => !knownAliases.has(alias)).map(alias => ({ alias, source: 'ssh-config', unavailable: true })),
      ]

      const paneHosts = [
        // ---- Hosts
        refreshError !== undefined && jsx('div', { className: 'sshwsp-error', role: 'alert', children: `${t('panel.refreshError')} · ${refreshError}` }),
        jsxs('section', { 'aria-label': t('hosts.title'), children: [
          jsxs('div', { className: 'sshwsp-page-heading', children: [
            jsx('h2', { children: t('hosts.title') }),
            jsxs('button', {
              className: 'sshwsp-add-connection', type: 'button', onClick: () => setImportOpen(true),
              'aria-haspopup': 'dialog',
              children: [jsx('span', { 'aria-hidden': 'true', children: '+' }), t('hosts.add')],
            }),
          ] }),
          connections.length > 0
            ? jsx('div', { className: 'sshwsp-connection-box', children: jsx(CappedList, {
                className: 'sshwsp-hosts',
                children: connections.map(host => jsx(HostCard, {
                  key: host.alias,
                  host,
                  t,
                  conn: connMap.get(host.alias),
                  autoConnect: host.enabled !== false && autoConnectSet.has(host.alias),
                  connecting: connectingSet.has(host.alias),
                  failure: failureMap.get(host.alias),
                  onBrowse: setBrowserAlias,
                  onEdit: setEditorHost,
                  onDelete: handleDelete,
                  onForgetKey: handleForgetKey,
                  onDisconnect: handleDisconnect,
                  onReconnect: handleReconnect,
                  deleteError: Object.hasOwn(deleteErrors, host.alias) ? deleteErrors[host.alias] : undefined,
                  deleting: deletingAlias === host.alias,
                })),
              }) })
            : (refreshError === undefined || listingGaps.storeError !== undefined) && jsxs('div', {
                className: 'sshwsp-connection-box sshwsp-connection-empty',
                role: 'status',
                children: [
                  loading ? t('panel.loading') : listingGaps.storeError !== undefined ? t('panel.storeError') : t('panel.empty'),
                  !loading && listingGaps.storeError === undefined && jsx('small', { children: t('panel.emptyHint') }),
                ],
              }),
          (listingGaps.storeError !== undefined || listingGaps.skipped.length > 0) && jsxs('div', {
            className: 'sshwsp-listing-notes',
            children: [
              listingGaps.storeError !== undefined && jsxs('div', {
                role: 'alert',
                children: [
                  (connections.length > 0 || loading) && jsx('div', { children: t('panel.storeError') }),
                  jsx('div', { className: 'sshwsp-empty-detail', children: String(listingGaps.storeError) }),
                ],
              }),
              listingGaps.skipped.length > 0 && jsx('div', { children: t('panel.skipped').replace('{n}', String(listingGaps.skipped.length)) }),
            ],
          }),
        ] }),
      ]

      // /status lists a mounted workspace by PATH, but the name the user gave it
      // is what the sidebar and the tabs call it. A row shows both, so a list of
      // near-identical remote paths stays scannable. When the record carries no
      // title — or the path is not a registered workspace at all — the last path
      // segment is the honest fallback rather than an empty line.
      const workspaceTitleOf = (wsPath) => {
        const record = (status.workspaces ?? []).find(workspace => workspace.path === wsPath)
        const title = typeof record?.title === 'string' ? record.title.trim() : ''
        if (title !== '') return title
        const trimmed = wsPath.replace(/[\\/]+$/u, '')
        const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
        return cut >= 0 ? trimmed.slice(cut + 1) : trimmed
      }

      const paneWorkspaces = [
        // ---- Mounted workspaces
        jsx('h3', { children: t('mounted.title') }),
        (status.mounted ?? []).length === 0
          ? jsx('div', { className: 'sshwsp-empty', children: t('mounted.none') })
          : jsx(CappedList, { className: 'sshwsp-mounts', children: (status.mounted ?? []).map((wsPath) => {
              const unmounting = unmountBusy === wsPath
              const discarding = discardBusy === wsPath
              const busy = unmounting || discarding
              const armedUnmount = unmountConfirm === wsPath
              const armedDiscard = discardConfirm === wsPath
              const goneHost = missingHostOf(wsPath, knownAliases, hostListingComplete)
              const offHost = offHosts.has(workspaceAliasOf(wsPath) ?? '')
              return jsxs('div', {
                key: wsPath,
                className: offHost ? 'sshwsp-mount sshwsp-mount-hostoff' : 'sshwsp-mount',
                'data-sshwsp-hostoff': offHost ? '1' : undefined,
                children: [
                // Two lines, not one: the name is what the sidebar calls this
                // workspace and the path is what every dialog asks for, so the
                // row carries both. One line held only the path, which made a
                // list of `/home/<user>/<similar>` entries impossible to scan.
                jsxs('div', { className: 'sshwsp-mount-info', children: [
                  jsxs('div', { className: 'sshwsp-mount-titlerow', children: [
                    goneHost !== null && jsx(MissingHostMark, { alias: goneHost, text: t('workspace.hostMissing') }),
                    React.createElement(RemoteMarkIcon, { size: 16, className: 'sshwsp-entry-icon' }),
                    jsx('span', { className: 'sshwsp-mount-title', children: workspaceTitleOf(wsPath) }),
                    offHost && jsx('span', { className: 'sshwsp-badge', children: t('hosts.powerOffBadge') }),
                  ]}),
                  jsx('span', { className: 'sshwsp-mount-path', children: wsPath }),
                ]}),
                armedUnmount
                  ? jsxs(Fragment, { children: [
                      jsx('button', {
                        className: 'sshwsp-btn',
                        disabled: busy,
                        // Same tooltip as the unarmed button: this IS that button
                        // once armed, and the armed state is the moment the
                        // consequence matters most.
                        title: t('mounted.detachHint'),
                        onClick: () => handleUnmount(wsPath),
                        children: unmounting ? t('mounted.unmounting') : t('mounted.confirmDetach'),
                      }),
                      jsx('button', {
                        className: 'sshwsp-btn',
                        disabled: busy,
                        onClick: () => setUnmountConfirm(null),
                        children: t('editor.cancel'),
                      }),
                    ]})
                  : armedDiscard
                    ? jsxs(Fragment, { children: [
                        jsx(DiscardChoices, {
                          t,
                          record: discardRecord,
                          sessions: discardSessions,
                          busy,
                          onRecord: setDiscardRecord,
                          onSessions: setDiscardSessions,
                        }),
                        jsx('button', {
                          className: 'sshwsp-btn sshwsp-btn-danger',
                          disabled: busy || (!discardRecord && !discardSessions),
                          title: t('workspace.deleteHint'),
                          onClick: () => handleDiscard(wsPath, discardRecord, discardSessions),
                          children: discarding ? t('workspace.deleting') : t('workspace.confirmDelete'),
                        }),
                        jsx('button', {
                          className: 'sshwsp-btn',
                          disabled: busy,
                          onClick: () => setDiscardConfirm(null),
                          children: t('editor.cancel'),
                        }),
                      ]})
                    : jsxs(Fragment, { children: [
                        jsx('button', {
                          className: 'sshwsp-btn',
                          disabled: busy,
                          title: t('mounted.detachHint'),
                          onClick: () => { setUnmountConfirm(wsPath); setDiscardConfirm(null) },
                          children: t('mounted.unmount'),
                        }),
                        jsx('button', {
                          className: 'sshwsp-btn sshwsp-btn-danger',
                          disabled: busy,
                          title: t('workspace.deleteHint'),
                          onClick: () => {
                            setDiscardConfirm(wsPath)
                            setUnmountConfirm(null)
                            setDiscardRecord(true)
                            setDiscardSessions(true)
                          },
                          children: t('workspace.delete'),
                        }),
                      ]}),
              ]})
            })}),
        // ---- Detached workspaces
        // Always rendered: an empty section is how the user learns that
        // "unmount" leaves something behind to re-enable, and where it went.
        // What "detached" means is one focus stop away instead of a paragraph
        // between the heading and the rows it describes.
        jsxs('h3', { children: [
          t('detached.title'),
          jsx(TipMark, { label: t('detached.title'), text: t('detached.hint') }),
        ]}),
        (status.disabled ?? []).length === 0
          ? jsx('div', { className: 'sshwsp-empty', children: t('detached.none') })
          : jsxs(Fragment, { children: [
              jsx(CappedList, { className: 'sshwsp-mounts', children: (status.disabled ?? []).map((wsPath) => {
                const enabling = enableBusy === wsPath
                const discarding = discardBusy === wsPath
                const busy = enabling || discarding
                // Same armed row as the mounted list, same two boxes: a detached
                // workspace is deleted by the same request, and the only thing
                // that differs is what "delete" means for a row that is already
                // off — which is exactly why the boxes have to be visible here
                // too instead of one fixed choice baked in.
                const armed = discardConfirm === wsPath
                const goneHost = missingHostOf(wsPath, knownAliases, hostListingComplete)
                return jsxs('div', { key: wsPath, className: 'sshwsp-mount sshwsp-mount-off', children: [
                  jsxs('div', { className: 'sshwsp-mount-info', children: [
                    jsxs('div', { className: 'sshwsp-mount-titlerow', children: [
                      goneHost !== null && jsx(MissingHostMark, { alias: goneHost, text: t('workspace.hostMissing') }),
                      React.createElement(RemoteMarkIcon, { size: 16, className: 'sshwsp-entry-icon' }),
                      jsx('span', { className: 'sshwsp-mount-title', children: workspaceTitleOf(wsPath) }),
                      // The state chip belongs on the title line, next to the
                      // name it qualifies, not after the path: "detached" is a
                      // fact about the workspace, and the path is only where it
                      // used to point.
                      jsx('span', { className: 'sshwsp-badge', children: t('detached.badge') }),
                    ]}),
                    jsx('span', { className: 'sshwsp-mount-path', children: wsPath }),
                  ]}),
                  armed
                    ? jsxs(Fragment, { children: [
                        jsx(DiscardChoices, {
                          t,
                          record: discardRecord,
                          sessions: discardSessions,
                          busy,
                          onRecord: setDiscardRecord,
                          onSessions: setDiscardSessions,
                        }),
                        jsx('button', {
                          className: 'sshwsp-btn sshwsp-btn-danger',
                          disabled: busy || (!discardRecord && !discardSessions),
                          // Kept on the CONFIRM button, not only on the unarmed
                          // one: this is the click that cannot be undone when the
                          // record box is ticked, so the explanation must not
                          // disappear on the way in.
                          title: t('workspace.deleteHint'),
                          onClick: () => handleDiscard(wsPath, discardRecord, discardSessions),
                          children: discarding ? t('workspace.deleting') : t('workspace.confirmDelete'),
                        }),
                        jsx('button', {
                          className: 'sshwsp-btn',
                          disabled: busy,
                          onClick: () => setDiscardConfirm(null),
                          children: t('editor.cancel'),
                        }),
                      ]})
                    : jsxs(Fragment, { children: [
                        jsx('button', {
                          className: 'sshwsp-btn',
                          disabled: busy,
                          onClick: () => handleEnable(wsPath),
                          children: enabling ? t('detached.enabling') : t('detached.enable'),
                        }),
                        jsx('button', {
                          className: 'sshwsp-btn sshwsp-btn-danger',
                          disabled: busy,
                          title: t('workspace.deleteHint'),
                          onClick: () => {
                            setDiscardConfirm(wsPath)
                            setDiscardRecord(true)
                            setDiscardSessions(true)
                          },
                          children: t('workspace.delete'),
                        }),
                      ]}),
                ]})
              })}),
            ]}),
      ]

      const paneSettings = [
        // ---- A server older than this client: say it once, at the top
        restartNeeded
          ? jsxs('div', { className: 'sshwsp-status sshwsp-status-warn', role: 'status', children: [
              jsx('strong', { children: t('settings.restartRequired') }),
              jsx('span', { children: t('settings.restartRequiredHint') }),
            ] })
          : null,
        // ---- Port forwards
        //
        // The form and the saved rows are their own chunk (`client.forwards.js`):
        // this is the largest block of the panel that a reader may never open, and
        // the settings tab draws it on every render once it is there. Everything
        // it WRITES stays here — the alias and port drafts, the busy flags, the
        // toast — because the panel owns the status poll those handlers call.
        jsx(React.Suspense, { fallback: null, children: jsx(LazyForwardsSection, {
          t,
          status,
          loading,
          loadError: refreshError,
          RemoteHostPicker,
          hosts: addedHosts,
          forwardHosts,
          forwardAlias: selectedForwardAlias,
          forwardRemotePort,
          forwardLocalPort,
          forwardBusy,
          portCheck,
          forwardRowBusy,
          forwardDeleteId,
          setForwardAlias,
          setForwardRemotePort,
          setForwardLocalPort,
          setPortCheck,
          setForwardDeleteId,
          handleAutoStart,
          handleForward,
          checkForwardPort,
          handleForwardToggle,
          handleForwardRemember,
          handleForwardDelete,
          handleUnforward,
          CappedList,
        }) }),
        // ---- Persistent remote shells
        // Only shown once the agent has opened one: an empty section would
        // suggest a control this panel does not own.
        (status.shells ?? []).length > 0 && jsxs('div', { children: [
          jsx('h3', { children: t('shells.title') }),
          (status.shells ?? []).map((shell) => jsxs('div', {
            key: `${shell.alias}:${shell.session}`,
            className: 'sshwsp-mount',
            children: [
              jsx('span', { className: 'sshwsp-mount-path', children: `${shell.alias} [${shell.session}]` }),
              jsx('span', {
                className: 'sshwsp-entry-meta',
                children: shell.alive ? t('shells.alive') : t('shells.closed'),
              }),
            ],
          })),
        ]}),
        // ---- File references (host paths inside an ssh:// session)
        // ONE title over the field, the way the prototype has it: the zone head
        // names the zone ("File reference settings") and the field label names
        // both halves of the setting — what a scheme is for, and what this one
        // is called. There used to be an `h4` between them, which gave the same
        // control two headings and pushed the box a line further from the thing
        // it belongs to.
        //
        // Both controls write straight through to the live matcher, so there is
        // no Apply button: the scheme box saves on Enter or on Save, and the
        // switch saves on click. The zone renders even when passthrough is
        // off (empty localPassthrough) because the settings still persist for
        // when it is switched on — the notice says they have no effect now.
        jsx('div', { className: 'sshwsp-section-head', children: [
          jsx('h3', { children: t('passthrough.group') }),
        ]}),
        !loading && status.passthrough?.enabled === false &&
          jsx('div', { className: 'sshwsp-passthrough-off', children: t('passthrough.disabled') }),
        // A value saved by an older build may no longer be legal (`file`, or a
        // one-character name). It is degraded rather than rewritten — the
        // store is the user's file — so the panel has to say which value is
        // stored, which one is actually in force, and that only a save confirms
        // the change. Without this line the prefix just "stops working" with no
        // visible cause.
        !loading && status.passthrough?.schemeWarning != null &&
          jsx('div', {
            className: 'sshwsp-passthrough-off sshwsp-passthrough-stale',
            children: (() => {
              const warning = status.passthrough.schemeWarning
              return t('passthrough.schemeWarning')
                .replace('{stored}', String(warning.stored))
                .replace('{effective}', String(warning.effective))
                .replace('{message}', String(warning.message))
            })(),
          }),
        // The scheme box used to be an unlabelled input: nothing on screen said
        // what a word typed into it would do, so the rule lived in a `title`.
        // The label is what makes the tip reachable without a mouse; it names
        // the whole setting, while the input keeps `passthrough.scheme` as its
        // own accessible name so renaming the label cannot rename the field.
        jsxs('div', { className: 'sshwsp-field', children: [
          jsxs('div', { className: 'sshwsp-field-label-row', children: [
            jsx('span', { className: 'sshwsp-field-label', children: t('passthrough.schemeLabel') }),
            jsx(TipMark, { label: t('passthrough.schemeLabel'), text: t('passthrough.schemeHint') }),
          ]}),
          jsxs('div', { className: 'sshwsp-passthrough-row', children: [
            jsx('input', {
              className: 'sshwsp-input',
              type: 'text',
              // Not `spellCheck: false` alone: the box holds a scheme name, and
              // both autocorrect and the OS credential/password manager offer to
              // "help" with a one-word field, which is never what is wanted here.
              autoComplete: 'off',
              spellCheck: false,
              value: passthroughSchemeValue,
              placeholder: t('passthrough.schemePlaceholder'),
              // A scheme name has no reason to be long. The limit is a comfort
              // bound, not a rule: the server publishes the real minimum and the
              // real syntax through `schemeRules`, and nothing here rejects on
              // width.
              maxLength: 32,
              'aria-label': t('passthrough.scheme'),
              disabled: passthroughBusy,
              onChange: (event) => setPassthroughScheme(event.target.value),
              onKeyDown: (event) => { if (event.key === 'Enter') savePassthroughScheme() },
            }),
            jsx('button', {
              className: 'sshwsp-btn',
              disabled: passthroughBusy,
              onClick: () => savePassthroughScheme(),
              children: t('passthrough.schemeSave'),
            }),
          ]}),
        ]}),
        jsx('label', {
          className: 'sshwsp-check sshwsp-passthrough-fallback',
          children: [
            jsx('input', {
              type: 'checkbox',
              className: 'sshwsp-switch',
              checked: status.passthrough?.remoteMissFallback === true,
              disabled: passthroughBusy,
              onChange: (event) => savePassthroughFallback(event.target.checked),
            }),
            jsx('span', { className: 'sshwsp-check-text', children: jsxs('span', {
              className: 'sshwsp-field-label-row',
              children: [
                jsx('span', { className: 'sshwsp-field-label', children: t('passthrough.fallback') }),
                jsx(TipMark, { label: t('passthrough.fallback'), text: t('passthrough.fallbackHint') }),
              ],
            }) }),
          ],
        }),
        // ---- Browse dialogs
        //
        // Its own section, the way the prototype has it: the two directory
        // pickers are the only place a file can appear, and whether they show
        // files is a property OF those dialogs, not of the file viewer below.
        // Filing it under "file viewing" was one heading too few and made the
        // switch look like it changed where a file opens.
        jsx('div', { className: 'sshwsp-section-head', children: [
          jsx('h3', { children: t('fileview.browserGroup') }),
        ]}),
        // Files appear as context rows — never as pickable targets. Off by
        // default: the pickers exist to choose a directory, and a file in the
        // way of that choice is the first thing a user would complain about.
        jsx('label', {
          className: 'sshwsp-check sshwsp-check-stacked',
          children: [
            jsx('input', {
              type: 'checkbox',
              className: 'sshwsp-switch',
              checked: status.preferences?.showFiles !== false,
              disabled: fileViewBusy,
              onChange: (event) => saveFileViewPreference({ showFiles: event.target.checked }),
            }),
            jsxs('span', { className: 'sshwsp-check-text', children: [
              jsxs('span', { className: 'sshwsp-field-label-row', children: [
                jsx('span', { className: 'sshwsp-field-label', children: t('fileview.showFiles') }),
                jsx(TipMark, { label: t('fileview.showFiles'), text: t('fileview.showFilesHint') }),
              ]}),
            ]}),
          ],
        }),
        // ---- File viewing (where a clicked tree file opens)
        //
        // A TWO-STATE switch, not a checkbox: "open in the right-hand tree"
        // is a real second answer, and a single box can only say "on/off" —
        // the user would have to guess what "off" falls back to. The composer
        // switch below it is a separate question and stays one: the composer
        // does not belong to any view, so it is on screen under a file tab too.
        jsx('div', { className: 'sshwsp-section-head', children: [
          jsx('h3', { children: t('fileview.group') }),
        ]}),
        // The segmented control gets its own line, with the question on the
        // left and the answer on the right: without a visible label the two
        // buttons read as a filter for the section rather than as the answer to
        // "where does a clicked file open".
        jsxs('div', { className: 'sshwsp-seg-row', children: [
          jsx('span', { className: 'sshwsp-field-label', children: t('fileview.target') }),
          jsx('div', {
            className: 'sshwsp-seg',
            role: 'radiogroup',
            'aria-label': t('fileview.target'),
            children: ['sidebar', 'conversation'].map((mode) => {
              const on = (status.preferences?.fileView ?? 'sidebar') === mode
              return jsx('button', {
                key: mode,
                type: 'button',
                role: 'radio',
                'aria-checked': on,
                className: on ? 'sshwsp-seg-btn sshwsp-seg-btn-on' : 'sshwsp-seg-btn',
                disabled: fileViewBusy,
                onClick: () => { if (!on) saveFileViewPreference({ fileView: mode }) },
                children: t(mode === 'sidebar' ? 'fileview.sidebar' : 'fileview.conversation'),
              })
            }),
          }),
        ]}),
        // The composer is a sticky seat UNDER the view area, not part of it, so
        // it stays on screen while a file tab is open. This is the switch that
        // gives the file the whole column instead. Default ON (the server's
        // default, mirrored here by `!== false`).
        //
        // Only when the target is the conversation: with the right-hand tree the
        // composer is not the same question (the file never covers it), and a
        // switch that cannot change anything is furniture — the prototype hides
        // the row outright rather than greying it out.
        (status.preferences?.fileView ?? 'sidebar') === 'conversation' && jsx('label', {
          className: 'sshwsp-check sshwsp-composer-toggle',
          children: [
            jsx('input', {
              type: 'checkbox',
              className: 'sshwsp-switch',
              checked: status.preferences?.hideComposer !== false,
              disabled: fileViewBusy,
              onChange: (event) => saveFileViewPreference({ hideComposer: event.target.checked }),
            }),
            jsxs('span', { className: 'sshwsp-check-text', children: [
              jsx('span', { className: 'sshwsp-field-label', children: t('fileview.hideComposer') }),
            ]}),
          ],
        }),
        // ---- Remote environment self-check
        // Rendered even when empty: the section is how a user DISCOVERS that a
        // missing remote tool is the reason a feature is degraded, and an
        // always-empty section teaches that it exists.
        //
        // Gated off for now — see SHOW_SELF_CHECK_SECTION. Both elements of the
        // section carry the guard, because they are one section: a heading with
        // no list under it would be worse than either half alone.
        SHOW_SELF_CHECK_SECTION && jsxs('div', { className: 'sshwsp-section-head', children: [
          jsx('h3', { children: t('check.title') }),
          jsx('button', {
            className: 'sshwsp-btn',
            disabled: checkBusy !== null || hosts.length === 0,
            onClick: () => runSelfCheck(hosts[0]?.alias),
            children: checkBusy !== null ? t('check.running') : t('check.run'),
          }),
        ]}),
        SHOW_SELF_CHECK_SECTION && (selfCheckRows.length === 0
          ? jsx('div', { className: 'sshwsp-empty', children: t('check.none') })
          : jsx(CappedList, {
              className: 'sshwsp-check',
              children: selfCheckRows.map((check) => {
                const summary = selfCheckSummary(check.rows, check.missing)
                const open = expandedChecks[check.alias] === true
                // Expandable even with nothing missing: "which tools were
                // checked" is the question a green row raises, and a card that
                // cannot answer it is a card the user learns to ignore.
                const canExpand = summary.total > 0 || summary.absentCount > 0
                return jsxs('div', {
                  key: check.alias,
                  className: 'sshwsp-mount sshwsp-mount-col',
                  children: [
                    // A real button, not a div with onClick: the disclosure has
                    // to be reachable by keyboard and has to announce whether it
                    // is open, and both come free with the element.
                    jsxs('button', {
                      type: 'button',
                      className: 'sshwsp-check-head',
                      'aria-expanded': canExpand ? open : undefined,
                      disabled: !canExpand,
                      onClick: () => setExpandedChecks((prev) => ({ ...prev, [check.alias]: !open })),
                      children: [
                        jsx('span', { className: 'sshwsp-check-caret', 'aria-hidden': 'true', children: canExpand ? (open ? '▾' : '▸') : '·' }),
                        jsx('span', { className: 'sshwsp-mount-path', children: check.alias }),
                        summary.absentCount > 0 && jsx('span', {
                          className: 'sshwsp-status sshwsp-status-warn',
                          children: `${summary.absentCount} ${t('check.absent')}`,
                        }),
                        summary.unknown.length > 0 && jsx('span', {
                          className: 'sshwsp-status sshwsp-status-off',
                          children: `${summary.unknown.length} ${t('check.unknown')}`,
                        }),
                        // The names, inline, when the list cannot be expanded —
                        // a count with no way to see what it counts is the
                        // puzzle this whole section exists to avoid.
                        !canExpand && (check.missing ?? []).length > 0 && jsx('span', {
                          className: 'sshwsp-check-inline',
                          children: (check.missing ?? []).join(', '),
                        }),
                        jsx('span', { className: 'sshwsp-check-spacer' }),
                        summary.total > 0 && jsx('span', {
                          className: 'sshwsp-entry-meta',
                          children: `${summary.present}/${summary.total} ${t('check.present')}`,
                        }),
                      ],
                    }),
                    open && jsx(SelfCheckList, { rows: check.rows, t }),
                  ],
                })
              }),
            })),
        // ---- Diagnostic report
        // The one artifact meant to be pasted in public. The hint states what
        // it contains (and that it is already masked), because "copy my
        // diagnostics" is a request a careful user should be able to refuse
        // with full information.
        //
        // The dot beside the title is the verdict: green when the server
        // judged everything fine, red when something needs attention, amber
        // when something could not be judged. It is derived server-side from
        // the same fields the report prints, so the dot and the paste cannot
        // disagree — and it is the ONE thing this section could not say
        // before: the report is a fact sheet with no verdict anywhere in it.
        //
        // "Copy" lives inside the report window, not here: copying only makes
        // sense once there is a report to copy, and a button that silently
        // produces a dialog instead of a clipboard entry (the no-clipboard
        // fallback) is a button whose label promised the wrong thing.
        jsxs('div', { className: 'sshwsp-section-head', children: [
          jsxs('h3', { className: 'sshwsp-report-title', children: [
            jsx('span', { children: t('support.title') }),
            diagnosis !== undefined && jsx('span', {
              className: `sshwsp-dot sshwsp-dot-${diagnosis.state === 'ok' ? 'ok' : diagnosis.state === 'warn' ? 'err' : 'warn'}`,
              role: 'img',
              title: diagnosis.state === 'ok'
                ? t('diagnosis.ok')
                : diagnosis.state === 'warn'
                  ? t('diagnosis.warn', { n: diagnosis.warn })
                  : t('diagnosis.unknown', { n: diagnosis.unknown }),
              'aria-label': diagnosis.state === 'ok'
                ? t('diagnosis.ok')
                : diagnosis.state === 'warn'
                  ? t('diagnosis.warn', { n: diagnosis.warn })
                  : t('diagnosis.unknown', { n: diagnosis.unknown }),
            }),
          ]}),
          // A button, not an `<a href>`: the panel may run under the Desktop
          // app's `dsh-app://` origin, where a relative href resolves against
          // that scheme and the window-open policy denies it. `openSupportBundle`
          // fetches the same bytes through the panel's own credentials and
          // renders them in a dialog, which works in both shells.
          jsx('button', {
            className: 'sshwsp-btn',
            disabled: supportBusy,
            title: t('support.hint'),
            onClick: openSupportBundle,
            children: supportBusy ? t('check.running') : t('support.open'),
          }),
        ]}),
        jsx('div', { className: 'sshwsp-entry-meta', children: t('support.hint') }),
        transferActionsSlot === 'missing' && jsx('div', {
          className: 'sshwsp-status sshwsp-status-warn',
          style: { marginTop: 8, padding: '8px 12px', borderRadius: 6, display: 'inline-block' },
          role: 'status',
          children: t('queue.slotMissing'),
        }),
        // The findings, in the panel, so a red dot is actionable without
        // opening anything: a dot that says "something is wrong" and names
        // nothing is a puzzle, not a report.
        //
        // The badge tone follows the same rule as the report's own lines: a
        // finding the report marked WARN is a warning (yellow), only a line
        // that names something actually broken is red, and "could not be
        // judged" stays quiet (it is the weakest of the three, not a second
        // kind of alarm). Keeping the two surfaces on one rule is what stops
        // the badge and the report from disagreeing about the same finding.
        (diagnosis.findings ?? []).length > 0 && jsxs('div', { className: 'sshwsp-diagnosis', children: [
          ...(diagnosis.findings ?? []).slice(0, 8).map(finding => jsxs('div', {
            key: `${finding.id}:${finding.alias ?? ''}:${finding.detail}`,
            className: 'sshwsp-diagnosis-row',
            children: [
              jsx('span', {
                className: `sshwsp-status ${findingToneOf(finding) === 'bad' ? 'sshwsp-status-err' : findingToneOf(finding) === 'warn' ? 'sshwsp-status-warn' : 'sshwsp-status-off'}`,
                children: finding.state === 'warn' ? t('diagnosis.warnLabel') : t('diagnosis.unknownLabel'),
              }),
              finding.alias !== undefined && jsx('span', { className: 'sshwsp-entry-meta', children: finding.alias }),
              jsx('span', { className: 'sshwsp-diagnosis-detail', children: finding.detail }),
            ],
          })),
          (diagnosis.findings ?? []).length > 8 && jsx('div', { className: 'sshwsp-entry-meta', children: t('audit.more', { n: diagnosis.findings.length }) }),
        ]}),

        // Advisory rows: the self-check's own observations, rendered BESIDE the
        // findings and visually quieter. A missing optional tool degrades one
        // feature and is often not even changeable on that host, so it must not
        // read as the reason the dot is a colour — which is exactly what listing
        // it as a finding used to do.
        (diagnosis.notes ?? []).length > 0 && jsxs('details', { className: 'sshwsp-diagnosis-notes', children: [
          jsx('summary', { children: t('diagnosis.notes', { n: (diagnosis.notes ?? []).length }) }),
          ...(diagnosis.notes ?? []).slice(0, 12).map(note => jsxs('div', {
            key: `${note.id}:${note.alias ?? ''}:${note.detail}`,
            className: 'sshwsp-diagnosis-row',
            children: [
              note.alias !== undefined && jsx('span', { className: 'sshwsp-entry-meta', children: note.alias }),
              jsx('span', { className: 'sshwsp-diagnosis-detail', children: note.detail }),
            ],
          })),
          (diagnosis.notes ?? []).length > 12 && jsx('div', { className: 'sshwsp-entry-meta', children: t('audit.more', { n: diagnosis.notes.length }) }),
        ]}),

        // ---- About: the ask and the three exits
        //
        // Last thing on the page, below a hairline. Settings is where a reader goes
        // looking for "what is this thing", so the question and where to answer it
        // belong here; they are not SETTINGS, though, and mixing them into the rows
        // above would put a link where the eye expects a control.
        //
        // `target="_blank"` rather than a click handler: the Host's window-open hook
        // admits http/https and hands them to the system browser (see the note on
        // the report dialog for the scheme trap this avoids), and `rel` keeps the
        // opened page from reaching back through `window.opener`.
        jsxs('div', { className: 'sshwsp-about', children: [
          jsxs('a', {
            className: 'sshwsp-about-star',
            href: ABOUT_LINKS.star,
            target: '_blank',
            rel: 'noreferrer noopener',
            children: [
              React.createElement(GitHubIcon, { size: 16 }),
              jsx('span', { children: t('about.starLead') }),
              jsx('span', { className: 'sshwsp-about-cta', children: t('about.starCta') }),
            ],
          }),
          jsx('nav', {
            className: 'sshwsp-about-links',
            'aria-label': t('about.links'),
            children: ABOUT_LINKS.items.map(item => jsxs('a', {
              key: item.key,
              className: 'sshwsp-about-link',
              href: item.href,
              target: '_blank',
              rel: 'noreferrer noopener',
              children: [
                jsx('span', { children: t(item.key) }),
                React.createElement(ExternalLinkIcon, { size: 11 }),
              ],
            })),
          }),
        ]}),
      ]

      // ---- The command audit
      //
      // A tab of its own rather than another section under settings: this is
      // the one surface that answers "what ran on my hosts", and it is the
      // question a user opens the panel FOR after something surprising
      // happened. Settings is where a number lives; this is where the rows do.
      //
      // The TABLE is its own chunk (`client.panel-audit.js`): it renders up to
      // two hundred monospace rows and exists only while this tab is open, so it
      // is the one part of the panel worth fetching on the gesture that shows it.
      // The rows, the retention draft and the filter are state here, because
      // they outlive a tab switch and the route is asked once per visit.
      const paneAudit = jsx(React.Suspense, { fallback: null, children: jsx(LazyAuditPane, {
        t,
        status,
        auditRows,
        auditBusy,
        auditError,
        auditWorkspace,
        auditRetention,
        auditSaveBusy,
        setAuditWorkspace,
        setAuditRetention,
        saveAuditRetention,
        loadAudit,
        copyAuditCommand,
        workspaceTitleOf,
        CappedList,
      }) })
      // Three tabs, not five: forwarding, the file-reference settings and the
      // diagnostic report are all "the rest of the panel" — they answer
      // questions about THIS workspace set rather than being places a user
      // visits on their own. Keeping them as separate tabs made the row wide
      // and each tab nearly empty.
      const panes = {
        hosts: paneHosts,
        workspaces: paneWorkspaces,
        audit: paneAudit,
        settings: paneSettings,
      }
      const visiblePane = panes[panelTab] ?? paneHosts

      return jsxs('div', { className: 'sshwsp', children: [
        jsxs('div', { className: 'sshwsp-panel-inner', children: [
          jsxs('div', { className: 'sshwsp-panel-head', children: [
            jsx('h2', { children: t('panel.title') }),
            jsx('button', { className: 'sshwsp-btn', onClick: refresh, disabled: loading, children: t('refresh') }),
          ]}),
          // The one place the panel admits an age. It says nothing about the
          // connection list (read live) and everything about the probe rows
          // (a cache that can be older than the user's last change to the host),
          // because that section is the one a user reads as "current".
          provenanceText(t, status.provenance?.capabilities) !== undefined && jsx('div', {
            className: 'sshwsp-provenance',
            children: `${t('provenance.selfCheck')} · ${provenanceText(t, status.provenance?.capabilities)}`,
          }),
          // Underline tabs, not a segmented control: the panel is a page of
          // sections rather than a filter bar, and the underline keeps the tab
          // row from competing with the section headings below it.
          jsx('div', {
            className: 'sshwsp-tabs',
            role: 'tablist',
            'aria-label': t('panel.tabsLabel'),
            onKeyDown: handleTabKeys,
            // `PANEL_TABS` is a list of IDS, not of records: dereferencing
            // `.id` off a string yields undefined, which renders five empty
            // buttons that all select the same pane. The parameter is the id.
            children: PANEL_TABS.map(id => jsx('button', {
              key: id,
              type: 'button',
              role: 'tab',
              id: panelTabIdOf(id),
              className: 'sshwsp-tab',
              'data-tab': id,
              'aria-selected': id === panelTab ? 'true' : 'false',
              'aria-controls': PANEL_TABPANEL_ID,
              tabIndex: id === panelTab ? 0 : -1,
              onClick: () => selectPanelTab(id),
              children: t(PANEL_TAB_KEYS[id]),
            })),
          }),
          // `jsxs`, not `jsx`: the pane is an ARRAY of static elements, and the
          // static-children entry point is what keeps React from asking each of
          // them for a key it does not need.
          jsxs('div', {
            className: 'sshwsp-tabpane',
            role: 'tabpanel',
            id: PANEL_TABPANEL_ID,
            'aria-labelledby': panelTabIdOf(panelTab),
            children: visiblePane,
          }),
        ]}),
        // ---- Diagnostic report dialog
        reportText !== null && jsx(DialogSlot, {
          component: ReportDialog,
          text: reportText,
          onClose: () => setReportText(null),
          onCopy: copyOpenReport,
          t,
        }),

        // ---- Browser dialog
        browserAlias !== null && jsx(DialogSlot, {
          component: DirectoryBrowser,
          alias: browserAlias,
          onClose: () => setBrowserAlias(null),
          onMount: (result) => {
            refresh()
            setBrowserAlias(null)
            selectPanelTab('workspaces')
            if (result?.workspacePath) notifyUser(t('remote.mounted', { path: result.workspacePath }))
          },
          ctx,
          t,
        }),

        // ---- Host editor dialog
        editorHost !== undefined && jsx(DialogSlot, {
          component: HostEditor,
          host: editorHost,
          t,
          onClose: () => setEditorHost(undefined),
          onSaved: () => { setEditorHost(undefined); refresh() },
        }),

        importOpen && jsx(DialogSlot, {
          component: SshConfigImportDialog,
          t,
          onClose: () => setImportOpen(false),
          onManual: () => { setImportOpen(false); setEditorHost(null) },
          onImported: (host) => {
            setHosts(previous => previous.some(row => row.alias === host.alias) ? previous : [...previous, host])
            setImportedAliases(previous => [...new Set([...previous, host.alias])])
            setImportOpen(false)
            refresh()
          },
        }),

      ]})

    }

    // =========================================================================
    // Host card
    // =========================================================================
    function HostCard ({ host, t, conn, autoConnect, connecting, failure, onBrowse, onEdit, onDelete, onForgetKey, onDisconnect, onReconnect, deleteError, deleting }) {
      const [expanded, setExpanded] = React.useState(false)
      const [action, setAction] = React.useState(null)
      const [connectionPending, setConnectionPending] = React.useState(null)
      const moreRef = React.useRef(null)
      const menuId = React.useId()
      const { alias } = host
      const missing = host.unavailable === true
      const editable = host.source === 'store'
      const live = conn?.state === 'connected'
      const busy = (conn?.inFlight ?? 0) > 0
      const retry = conn?.retry
      // The switch shows the DESIRED state: a live connection, or a host the
      // user switched on earlier (the intent survives restarts, see
      // lib/host-intent.js). The status line beside it is what says whether
      // that state is reached yet. Without this the switch read "off" for the
      // whole startup handshake — exactly when the user looks at it — and the
      // persisted setting looked lost.
      const wanted = autoConnect === true
      const on = live || wanted
      // The activation restore is still dialing this host. `retry` wins when it
      // exists (a failed attempt has its own, more precise sentence).
      const starting = connecting === true && wanted && !live && retry === undefined
      // Why a host that is not live is not necessarily merely "not connected":
      //
      //  - `failure` (shipped by /status) is the engine's last FAILED attempt. A
      //    fatal error arms no background retry, so this is the only evidence
      //    of it;
      //  - a `retry` row exists because the connection is already down;
      //  - `broken` is a socket that died before any retry row was consulted.
      //
      // All three are connection failures, and each used to fall back to the
      // neutral "not connected" dot — which reads as "never tried", the wrong
      // message right after an automatic connect failed.
      const failureText = live ? undefined
        : (typeof failure === 'string' && failure !== ''
            ? failure
            : (typeof retry?.lastError === 'string' && retry.lastError !== '' ? retry.lastError : undefined))
      // A failure only belongs to a host the user ENABLED. The switch is the
      // statement "this host should be connected", so while it is off the line
      // reports the plain fact — not connected — instead of a failure from an
      // attempt the user did not ask for (a probe, a mount, or a retry left
      // over from before the switch went off). Those records are kept in the
      // engine, they are just not this host's status right now.
      const failed = on && !live && !starting &&
        (failureText !== undefined || retry !== undefined || conn?.state === 'broken')
      // The countdown goes BESIDE the failure sentence, not instead of it: the
      // state is "it failed", and the retry is what is being done about it.
      const retryLabel = retry === undefined || retry.phase === 'gave-up'
        ? undefined
        : retry.phase === 'connecting'
          ? t('connections.reconnectingNow', { n: retry.attempts })
          : t('connections.reconnecting', {
              n: retry.attempts,
              s: Math.max(0, Math.round(((retry.nextAt ?? 0) - Date.now()) / 1000)),
            })
      const stateLabel = (() => {
        if (connectionPending === 'disconnect') return t('hosts.disconnecting')
        if (connectionPending === 'connect') return t('connections.retrying')
        if (live) return t('connections.connected')
        // Switched off: the answer is always the same, whatever happened on
        // this host before. A disabled host must not wear a red failure dot for
        // a connection nobody asked it to keep.
        if (!on) return t('connections.idle')
        if (missing) return t('hosts.importMissing')
        if (starting) return t('connections.autoConnecting')
        if (failed) return t('connections.failed')
        return t('connections.idle')
      })()
      const dot = connectionPending !== null ? 'warn' : live ? 'ok' : !on ? 'idle'
        : missing ? 'err' : failed ? 'err' : starting ? 'warn' : 'idle'
      // A host whose config vanished can still be switched OFF (that is how the
      // stored intent is dropped); switching it ON has nowhere to dial.
      const connectionDisabled = (live ? busy : (missing && !on)) || connectionPending !== null
      const connectionLabel = on
        ? t(wanted ? 'hosts.disconnectAuto' : 'hosts.disconnect')
        : t(retry ? 'connections.retry' : 'hosts.connect')
      const connectionHint = live && busy ? t('hosts.disconnectBusy') : undefined

      const changeConnection = async (disconnect, isRetry) => {
        setConnectionPending(disconnect ? 'disconnect' : 'connect')
        try {
          if (disconnect) await onDisconnect(alias)
          else await onReconnect(alias, isRetry)
        } finally {
          setConnectionPending(null)
        }
      }

      const closeMenu = React.useCallback((restoreFocus = true) => {
        setExpanded(false)
        if (restoreFocus) moreRef.current?.focus({ preventScroll: true })
      }, [])
      const select = (run) => () => {
        closeMenu()
        return run()
      }
      const closeDialog = () => { if (!deleting) setAction(null) }
      const deleteLabel = t(editable ? 'hosts.delete' : 'hosts.removeImport')
      const menuLabel = t('hosts.more', { alias })

      return jsxs('div', { className: 'sshwsp-host', children: [
        jsxs('div', { className: 'sshwsp-host-row', children: [
          jsx('button', {
            key: 'connection',
            type: 'button',
            role: 'switch',
            'aria-checked': on,
            'aria-label': t('hosts.connectionSwitch', { alias }),
            title: connectionHint ?? connectionLabel,
            className: on ? 'sshwsp-switch sshwsp-switch-on' : 'sshwsp-switch',
            disabled: connectionDisabled,
            // The switch clears stored intent even when no socket exists yet.
            onClick: () => changeConnection(on, retry !== undefined),
            children: jsx('span', { className: 'sshwsp-switch-knob' }),
          }),
          jsx('span', { className: 'sshwsp-host-icon', children: jsx(ServerIcon, { size: 16 }) }),
          jsxs('div', { className: 'sshwsp-host-info', children: [
            jsx('div', { className: 'sshwsp-host-alias', children: alias }),
            jsxs('div', {
              className: 'sshwsp-host-status',
              role: 'status',
              // A switched-off host whose SSH config entry vanished still says
              // "not connected" (that is what the switch state means); the
              // reason it cannot be switched on lives in the tooltip instead of
              // replacing the status with a red sentence.
              ...(missing && !on ? { title: t('hosts.importMissing') } : {}),
              children: [
              jsx('span', { className: `sshwsp-dot sshwsp-dot-${dot}`, 'aria-hidden': 'true' }),
              jsx('span', { children: stateLabel }),
              failed && retryLabel !== undefined && jsx('span', { children: retryLabel }),
              live && busy && jsx('span', { children: t('connections.inFlight', { n: conn.inFlight }) }),
            ]}),
          ]}),
          jsxs('div', { className: 'sshwsp-host-actions', children: [
            jsx('button', {
              key: 'more',
              ref: moreRef,
              type: 'button',
              className: 'sshwsp-icon-btn sshwsp-host-more',
              title: menuLabel,
              'aria-label': menuLabel,
              'aria-haspopup': 'menu',
              'aria-expanded': expanded,
              'aria-controls': expanded ? menuId : undefined,
              disabled: deleting,
              onClick: () => setExpanded(!expanded),
              onKeyDown: event => {
                if (event.key !== 'ArrowDown') return
                event.preventDefault()
                setExpanded(true)
              },
              children: '⋯',
            }),
            jsx('button', {
              key: 'browse',
              type: 'button',
              className: 'sshwsp-icon-btn',
              title: t('hosts.browse'),
              'aria-label': t('hosts.browse'),
              disabled: missing || connectionPending !== null,
              onClick: () => onBrowse(alias),
              children: jsx(FolderIcon, { size: 17 }),
            }),
          ]}),
        ]}),
        failed && failureText !== undefined && jsx('div', { className: 'sshwsp-error sshwsp-host-error', children: failureText }),
        expanded && jsx(HostActionMenu, {
          id: menuId,
          label: menuLabel,
          anchorRef: moreRef,
          onClose: closeMenu,
          // One menu for every host type. Editing lives in the details dialog's
          // pencil (the documented entry point), so it is not duplicated here,
          // and there is no separate "allow new workspaces" switch any more:
          // whether a host can be used is decided by its connection switch.
          rows: [
            { key: 'details', label: t('hosts.details'), icon: ServerIcon, onClick: select(() => setAction('details')) },
            !missing && {
              key: 'reconnect', label: t(connectionPending === 'connect' ? 'connections.retrying' : 'hosts.reconnect'), icon: RefreshIcon,
              disabled: connectionPending !== null, onClick: select(() => changeConnection(false, true)),
            },
            !missing && { key: 'forget', label: t('hosts.forgetKey'), icon: CloseIcon, onClick: select(() => setAction('forget')) },
            { key: 'delete', label: deleteLabel, icon: TrashIcon, danger: true, onClick: select(() => setAction('delete')) },
          ].filter(Boolean),
        }),
        action === 'details' && jsx(HostDetailsDialog, {
          t, host, onClose: closeDialog,
          onEdit: !missing ? () => { setAction(null); onEdit(host) } : undefined,
          dot, stateLabel,
        }),
        action === 'forget' && jsx(HostActionDialog, {
          t, title: t('hosts.forgetKey'), onClose: closeDialog, confirmLabel: t('hosts.forgetKeyConfirm'),
          onConfirm: () => { setAction(null); onForgetKey(alias) },
          children: jsx('p', { children: t('hosts.forgetKeyDesc') }),
        }),
        action === 'delete' && jsx(HostActionDialog, {
          t, title: deleteLabel, onClose: closeDialog, busy: deleting,
          confirmLabel: t(deleting ? 'hosts.deleting' : editable ? 'hosts.deleteConfirm' : 'hosts.removeImport'),
          onConfirm: async () => { if (await onDelete(host)) setAction(null) },
          children: [
            jsx('p', { children: t(editable ? 'hosts.deleteDesc' : 'hosts.removeImportDesc') }),
            deleteError && jsx('div', { className: 'sshwsp-error', role: 'alert', children: deleteError }),
          ],
        }),
      ] })
    }

    function TrashIcon () {
      return jsx('svg', {
        viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        children: jsx('path', { d: MENU_GLYPH_PATHS.delete.join(' ') }),
      })
    }

    function HostActionMenu ({ id, label, anchorRef, rows, onClose }) {
      const menuRef = useMenuKeyboard({ open: true, items: rows.length, onClose })

      React.useLayoutEffect(() => {
        const menu = menuRef.current
        const anchor = anchorRef.current
        if (menu === null || anchor === null) return
        const place = () => {
          const trigger = anchor.getBoundingClientRect()
          const { width, height } = menu.getBoundingClientRect()
          const left = Math.max(8, Math.min(trigger.right - width, window.innerWidth - width - 8))
          const below = trigger.bottom + 6
          const above = trigger.top - height - 6
          const bottomLimit = window.innerHeight - height - 8
          const top = below <= bottomLimit ? below : above >= 8 ? above : Math.max(8, bottomLimit)
          menu.style.left = `${left}px`
          menu.style.top = `${top}px`
        }
        place()
        window.addEventListener('resize', place)
        return () => window.removeEventListener('resize', place)
      }, [anchorRef, menuRef, rows.length])

      React.useEffect(() => {
        const onPointerDown = (event) => {
          if (menuRef.current?.contains(event.target) || anchorRef.current?.contains(event.target)) return
          onClose(false)
        }
        const onScroll = (event) => {
          if (!menuRef.current?.contains(event.target)) onClose()
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('scroll', onScroll, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('scroll', onScroll, true)
        }
      }, [anchorRef, menuRef, onClose])

      return modalLayer(jsx('div', {
        ref: menuRef, id, role: 'menu', 'aria-label': label, className: 'sshwsp-flowmenu sshwsp-host-menu',
        onKeyDown: event => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          onClose()
        },
        children: rows.map(row => jsxs(Fragment, { key: row.key, children: [
          row.danger && jsx('div', { className: 'sshwsp-menusep', role: 'separator' }),
          jsxs('button', {
            type: 'button', role: 'menuitem', tabIndex: -1, disabled: row.disabled,
            className: row.danger ? 'sshwsp-menuitem sshwsp-menuitem-danger' : 'sshwsp-menuitem',
            onClick: row.onClick,
            children: [jsx(row.icon, { size: 16, className: row.accentIcon ? 'sshwsp-host-menu-icon-accent' : undefined }), row.label],
          }),
        ] })),
      }))
    }

    function HostDetailsDialog ({ t, host, onClose, onEdit, dot, stateLabel }) {
      const dialog = useDialogA11y({ onClose, label: t('hosts.detailsTitle', { alias: host.alias }) })
      const identityFile = host.identityFile === undefined ? host.keyPath : host.identityFile
      const fields = [
        ['editor.alias', host.alias],
        ['editor.host', host.host],
        ['editor.port', host.port],
        ['editor.user', host.user],
        ['hosts.details.identity', identityFile],
      ]

      return modalLayer(jsx('div', { className: 'sshwsp-backdrop', ...backdropDismiss(onClose), children:
        jsxs('div', {
          className: 'sshwsp-dialog sshwsp-host-inspector',
          ...dialog.props, ref: dialog.bodyRef, tabIndex: -1,
          children: [
            jsxs('header', { className: 'sshwsp-inspector-head', children: [
              jsxs('div', { children: [
                jsxs('div', { className: 'sshwsp-inspector-title', children: [
                  jsx('span', { className: 'sshwsp-host-icon', children: jsx(GlobeIcon, { size: 18 }) }),
                  jsx('h2', { id: dialog.titleId, children: host.alias }),
                ] }),
                jsxs('span', { className: 'sshwsp-inspector-badge', title: stateLabel, children: [
                  jsx('span', { className: `sshwsp-dot sshwsp-dot-${dot}`, 'aria-hidden': 'true' }),
                  'SSH',
                ] }),
              ] }),
              jsxs('div', { className: 'sshwsp-host-actions', children: [
                onEdit && jsx('button', {
                  key: 'edit', type: 'button', className: 'sshwsp-icon-btn', 'aria-label': t('hosts.edit'),
                  title: t('hosts.edit'), onClick: onEdit,
                  children: jsx('svg', {
                    viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor',
                    strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
                    children: jsx('path', { d: MENU_GLYPH_PATHS.rename.join(' ') }),
                  }),
                }),
                jsx('button', {
                  key: 'close', type: 'button', className: 'sshwsp-icon-btn', 'aria-label': t('dialog.close'),
                  title: t('dialog.close'), onClick: onClose, children: jsx(CloseIcon, { size: 16 }),
                }),
              ] }),
            ] }),
            jsx('div', { className: 'sshwsp-inspector-body', children:
              jsx('dl', { className: 'sshwsp-inspector-table', children: fields.map(([key, value]) =>
                jsxs('div', { key, className: 'sshwsp-inspector-field', children: [
                  jsx('dt', { children: t(key) }),
                  jsx('dd', { children: value === '' ? '—' : value ?? '—' }),
                ] }),
              ) }),
            }),
          ],
        }),
      }))
    }

    function HostActionDialog ({ t, title, onClose, onConfirm, confirmLabel, busy, children }) {
      const dialog = useDialogA11y({ onClose, label: title, busy })
      return modalLayer(jsx('div', { className: 'sshwsp-backdrop', ...backdropDismiss(onClose), children:
        jsxs('div', {
          className: 'sshwsp-dialog sshwsp-dialog-narrow sshwsp-host-dialog',
          ...dialog.props, ref: dialog.bodyRef, tabIndex: -1,
          children: [
            jsx('div', { className: 'sshwsp-dlg-head', children: jsx('h2', { id: dialog.titleId, children: title }) }),
            jsx('div', { className: 'sshwsp-dialog-body sshwsp-host-dialog-body', children }),
            jsxs('div', { className: 'sshwsp-dialog-footer', children: [
              jsx('button', {
                type: 'button', className: 'sshwsp-btn', disabled: busy,
                onClick: onClose, children: t('hosts.deleteCancel'),
              }),
              jsx('button', {
                type: 'button', className: 'sshwsp-btn sshwsp-btn-danger', disabled: busy,
                onClick: onConfirm, children: confirmLabel,
              }),
            ] }),
          ],
        }),
      }))
    }

    exports.RemoteWorkspacePanel = RemoteWorkspacePanel
    return module.exports
  },
})
