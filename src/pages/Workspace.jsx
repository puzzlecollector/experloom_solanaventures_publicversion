import { tr, locale, searchText } from '../locale'
import {
  LiveOverview,
  LiveLibrary,
  LiveContributions,
  LiveOwnership,
  LiveSettings,
} from '../live/Workspace'
import { useMemo, useState } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  LayoutDashboard,
  Layers,
  BookOpen,
  Bookmark,
  Target,
  Settings,
  Bell,
  Wallet,
  Download,
  MoreHorizontal,
  Eye,
  Pause,
  Play,
  Check,
  FileText,
  ExternalLink,
  Fingerprint,
  Copy,
  Search,
  Trash2,
  ChevronRight,
  Clock3,
  CircleDollarSign,
  Sparkles,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react'
import {
  Button,
  Eyebrow,
  Avatar,
  Pill,
  EmptyState,
  ExperienceCard,
  Modal,
  Field,
  useUI,
} from '../components'
import { useStore, money, dateLabel, downloadJSON, clearFiles, priceFor } from '../store'
import { seedExperiences, licenseTypes, categories } from '../data'
import OwnershipPanel from './OwnershipPanel'
import { PREVIEW_ACCOUNT, assetOwner } from '../chain'
import { TaskWorkspace } from '../marketplace/Company'

const tabs = [
  ['overview', 'Overview', LayoutDashboard],
  ['ownership', 'Payments & ownership', Fingerprint],
  ['contributions', 'My contributions', Layers],
  ['library', 'Knowledge library', BookOpen],
  ['saved', 'Saved experiences', Bookmark],
  ['requests', 'My requests', Target],
  ['settings', 'Settings', Settings],
]

export default function Workspace() {
  const { tab = 'overview' } = useParams()
  const activeTab = tabs.some((item) => item[0] === tab) ? tab : 'overview'
  const { state } = useStore()
  const { openWallet, openNotifications } = useUI()
  const unread = state.notifications.filter((item) => !item.read).length
  return (
    <div className="app-page workspace-page">
      <div className="workspace-shell">
        <aside className="workspace-sidebar">
          <div className="workspace-profile">
            <Avatar name={state.profile.name || 'You'} color="#d3b794" />
            <div>
              <strong>{tr(state.profile.name || 'Your workspace')}</strong>
              <span>{tr(state.profile.organization || 'A new perspective')}</span>
            </div>
          </div>
          <Eyebrow>{tr('YOUR CORNER OF THE COLLECTIVE')}</Eyebrow>
          <nav aria-label={tr('Workspace navigation')}>
            {tabs.map(([path, label, Icon]) => (
              <NavLink
                key={path}
                to={path === 'overview' ? '/workspace' : `/workspace/${path}`}
                end
                className={activeTab === path ? 'active' : ''}
              >
                <Icon size={18} />
                <span>{tr(label)}</span>
                {tr(
                  path === 'saved' && state.saved.length > 0 && (
                    <small>{tr(state.saved.length)}</small>
                  ),
                )}
                {tr(
                  path === 'library' && state.purchases.length > 0 && (
                    <small>
                      {tr(
                        state.purchases.reduce((sum, purchase) => sum + purchase.items.length, 0),
                      )}
                    </small>
                  ),
                )}
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-wallet">
            <Wallet size={19} />
            <span>{tr('Wallet balance')}</span>
            <strong>{tr(money(state.wallet.balance))}</strong>
            <button className="text-btn" onClick={openWallet}>
              {tr(state.wallet.connected ? 'Manage wallet' : 'Connect wallet')}
              <ArrowUpRight size={14} />
            </button>
          </div>
          <Link to="/contribute" className="sidebar-contribute">
            <Plus size={17} />
            <span>
              {tr('A new experience')}
              <br />
              <strong>{tr('starts with you.')}</strong>
            </span>
            <ArrowUpRight size={16} />
          </Link>
        </aside>
        <div className="workspace-main">
          <div className="workspace-topline">
            <span>
              {tr('WORKSPACE ')}
              <span>
                {tr('/ ')}
                {tr(tabs.find((item) => item[0] === activeTab)[1].toUpperCase())}
              </span>
            </span>
            <div>
              <Pill>{tr('SOLANA DEVNET')}</Pill>
              <button
                className="icon-btn notification-trigger"
                aria-label={tr('Notifications, {0} unread', [unread])}
                onClick={openNotifications}
              >
                <Bell size={19} />
                {tr(unread > 0 && <i />)}
              </button>
            </div>
          </div>
          {tr(activeTab === 'overview' && <LiveOverview />)}
          {tr(activeTab === 'ownership' && <LiveOwnership />)}
          {tr(activeTab === 'contributions' && <LiveContributions />)}
          {tr(activeTab === 'library' && <LiveLibrary />)}
          {tr(activeTab === 'saved' && <Saved />)}
          {tr(activeTab === 'requests' && <TaskWorkspace />)}
          {tr(activeTab === 'settings' && <LiveSettings />)}
        </div>
      </div>
    </div>
  )
}

function Saved() {
  const { state, experiences } = useStore()
  const items = experiences.filter((item) => state.saved.includes(item.id))
  return (
    <>
      <div className="workspace-heading">
        <div>
          <Eyebrow>{tr('FOLLOW YOUR CURIOSITY')}</Eyebrow>
          <h1>
            {tr('A few things')}
            <br />
            <em>{tr('worth coming back to.')}</em>
          </h1>
          <p>{tr('Your saved experiences, all in one place.')}</p>
        </div>
      </div>
      {tr(
        items.length ? (
          <div className="workspace-saved-grid">
            {items.map((item) => (
              <ExperienceCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Bookmark}
            title={tr('Keep a little curiosity for later.')}
            text="Tap the bookmark on any experience to save it here."
          >
            <Button to="/explore" arrow>
              {tr('Find something interesting')}
            </Button>
          </EmptyState>
        ),
      )}
    </>
  )
}
