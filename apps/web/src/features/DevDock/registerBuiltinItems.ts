import {
  Activity,
  ArrowUpDown,
  Bot,
  Cpu,
  Database,
  Flag,
  Gauge,
  GraduationCap,
  Layers3,
  LayoutGrid,
  MemoryStick,
  RotateCw,
  Route,
  Ruler,
  ScanEye,
} from 'lucide-react';

import FlagOverrideBadge from '@/features/DevFeatureFlagPanel/Badge';

import { triggerResetOnboarding } from './actions';
import { type DevDockItem, registerDevDockItems } from './registry';
import { useDevDockStore } from './store';

const subscribeDevDock = (listener: () => void) => useDevDockStore.subscribe(listener);

export const registerBuiltinDevDockItems = () => {
  const items: DevDockItem[] = [
    {
      defaultPinned: true,
      icon: Bot,
      id: 'agent-mock',
      label: 'Agent Mock',
      load: () => import('@/features/AgentMockDevtools'),
      type: 'panel',
    },
    {
      badge: FlagOverrideBadge,
      defaultPinned: true,
      icon: Flag,
      id: 'feature-flags',
      label: 'Feature Flags',
      load: () => import('@/features/DevFeatureFlagPanel'),
      type: 'panel',
    },
    {
      defaultPinned: true,
      icon: LayoutGrid,
      id: 'render-gallery',
      label: 'Render Gallery',
      load: () => import('@/features/DevPanel/RenderGallery'),
      type: 'panel',
    },
    {
      defaultPinned: true,
      icon: Database,
      id: 'local-database',
      label: 'Local Database',
      load: () => import('@/features/DevPanel/LocalDatabase'),
      type: 'panel',
    },
    {
      defaultPinned: true,
      icon: Layers3,
      id: 'replica',
      label: 'Replica',
      load: () => import('@/features/DevPanel/Replica'),
      type: 'panel',
    },
    {
      defaultPinned: true,
      icon: Route,
      id: 'route-path',
      label: 'Route Path',
      load: () => import('./widgets/RoutePathWidget'),
      slot: 'center',
      type: 'readout',
    },
    {
      defaultPinned: true,
      icon: Gauge,
      id: 'fps',
      label: 'FPS',
      load: () => import('./widgets/FpsWidget'),
      slot: 'right',
      type: 'readout',
    },
    {
      defaultPinned: true,
      icon: Activity,
      id: 'cls',
      label: 'CLS',
      load: () => import('./widgets/ClsWidget'),
      slot: 'right',
      type: 'readout',
    },
    {
      defaultPinned: true,
      icon: MemoryStick,
      id: 'memory',
      label: 'Memory',
      load: () => import('./widgets/MemoryWidget'),
      slot: 'right',
      type: 'readout',
    },
    {
      defaultPinned: true,
      icon: Cpu,
      id: 'cpu-pressure',
      label: 'CPU',
      load: () => import('./widgets/CpuPressureWidget'),
      slot: 'right',
      type: 'readout',
    },
    {
      getChecked: () => useDevDockStore.getState().mesurer,
      icon: Ruler,
      id: 'mesurer',
      label: 'Mesurer',
      onToggle: (checked) => useDevDockStore.getState().setMesurer(checked),
      subscribe: subscribeDevDock,
      type: 'toggle',
    },
    {
      getChecked: () => useDevDockStore.getState().reactScan,
      icon: ScanEye,
      id: 'react-scan',
      label: 'React Scan',
      onToggle: (checked) => useDevDockStore.getState().setReactScan(checked),
      subscribe: subscribeDevDock,
      type: 'toggle',
    },
    {
      getChecked: () => useDevDockStore.getState().scrollDebug,
      icon: ArrowUpDown,
      id: 'scroll-debug',
      label: 'Scroll debug',
      onToggle: (checked) => useDevDockStore.getState().setScrollDebug(checked),
      subscribe: subscribeDevDock,
      type: 'toggle',
    },
    {
      icon: RotateCw,
      id: 'reload',
      label: 'Reload',
      onTrigger: () => window.location.reload(),
      type: 'action',
    },
    {
      icon: GraduationCap,
      id: 'reset-onboarding',
      label: 'Reset Onboarding',
      onTrigger: triggerResetOnboarding,
      type: 'action',
    },
  ];

  registerDevDockItems(items);
};
