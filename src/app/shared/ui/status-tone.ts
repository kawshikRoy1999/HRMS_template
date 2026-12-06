export type StatusTone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger';

const groups = [
  ['success', ['acknowledged', 'active', 'approved', 'attached', 'available', 'complete', 'completed', 'current', 'enrolled', 'generated', 'issued', 'joined', 'offer accepted', 'paid', 'passed', 'present', 'published', 'ready', 'ready to join', 'resolved', 'sent', 'settled', 'succeeded', 'uploaded', 'verified']],
  ['warning', ['documents pending', 'in review', 'invited', 'late arrival', 'open', 'pending', 'pending approval', 'waiting on client']],
  ['danger', ['absent', 'blocked', 'cancelled', 'declined', 'denied', 'failed', 'invalid', 'missing punch', 'rejected', 'suspended']],
  ['info', ['applied', 'clearance', 'in progress', 'interview', 'notice period', 'offer sent', 'on leave', 'onboarding', 'scheduled', 'screening', 'trial']],
] as const;

const tones = new Map<string, StatusTone>(groups.flatMap(([tone, labels]) => labels.map(label => [label, tone] as const)));

/** Unknown and inactive states use the neutral tone. */
export function recordStatusTone(label: string): StatusTone {
  return tones.get(label.trim().toLowerCase()) ?? 'neutral';
}
