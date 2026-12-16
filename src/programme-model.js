import {panelGroups} from './panels.js';
// Project only editable programme fields; never persist UI state or seed metadata.
export function sanitizeSession(source = {}) {
  const text = key => typeof source[key] === 'string' ? source[key].trim() : '';
  const presenterIds = [...new Set((Array.isArray(source.presenterIds) ? source.presenterIds : [])
    .filter(id => typeof id === 'string').map(id => id.trim()).filter(Boolean))];
  const group=panelGroups[source.groupIndex];
  return {
    day: text('day') || '18', time: text('time'), end: text('end'),
    titleEn: text('titleEn'), titleHr: text('titleHr'), room: text('room'),
    type: text('type') === 'hidden' ? 'Panel' : text('type') || 'Panel',
    descriptionEn: source.descriptionEn === undefined ? group?.descriptionEn || '' : text('descriptionEn'), descriptionHr: source.descriptionHr === undefined ? group?.descriptionHr || '' : text('descriptionHr'),
    noteEn: text('noteEn'), noteHr: text('noteHr'),
    groupIndex: Number.isInteger(source.groupIndex) ? source.groupIndex : -1,
    speakersTbc: source.speakersTbc === true,
    presenterIds, moderatorId: text('moderatorId'),
    status: source.status === 'hidden' || source.type === 'hidden' ? 'hidden' : 'published'
  };
}
