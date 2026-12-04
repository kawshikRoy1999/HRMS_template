import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const icons: Readonly<Record<string, string>> = {
  'activity': 'M3 12h4l3-8 4 16 3-8h4',
  'arrow-down': 'M12 5v14m-6-6 6 6 6-6',
  'arrow-left': 'M19 12H5m7 7-7-7 7-7',
  'arrow-right': 'M5 12h14m-7-7 7 7-7 7',
  'arrow-up': 'M12 19V5m-6 6 6-6 6 6',
  'arrow-up-down': 'M8 4v16m-4-4 4 4 4-4m4 4V4m-4 4 4-4 4 4',
  'arrow-up-right': 'M7 17 17 7M7 7h10v10',
  'bell': 'M18 8a6 6 0 0 0-12 0c0 7-3 8-3 10h18c0-2-3-3-3-10m-7.7 13a2 2 0 0 0 3.4 0',
  'box': 'M3.6 7 12 2.5 20.4 7a1 1 0 0 1 .6.9v8.2a1 1 0 0 1-.6.9L12 21.5 3.6 17a1 1 0 0 1-.6-.9V7.9a1 1 0 0 1 .6-.9ZM3.5 7.5 12 12l8.5-4.5M12 12v9m-4.5-16 9 4.8',
  'briefcase': 'M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm-1 6a22 22 0 0 0 18 0m-9 1v2',
  'building': 'M3 21h18M5 21V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15M9 8h.01m5.99 0h.01M9 12h.01m5.99 0h.01M10 21v-4h4v4',
  'calendar': 'M8 3v4m8-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 9h2m4 0h2m-8 3h2',
  'chart': 'M3 3v17h18m-13-5v-4m5 4V6m5 9V9',
  'check': 'm5 12 4 4L19 6',
  'check-circle': 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 12l2.5 2.5L16 9',
  'chevron-down': 'm6 9 6 6 6-6',
  'chevron-left': 'm15 18-6-6 6-6',
  'chevron-right': 'm9 18 6-6-6-6',
  'chevrons-left': 'm11 17-5-5 5-5m7 10-5-5 5-5',
  'chevrons-right': 'm13 17 5-5-5-5M6 17l5-5-5-5',
  'chevrons-up-down': 'm8 9 4-4 4 4m-8 6 4 4 4-4',
  'circle-help': 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-13-3a3 3 0 0 1 6 0c0 2-3 2.5-3 4m0 4h.01',
  'clipboard-check': 'M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3m-6-2h6v4H9zm0 11 2 2 4-4',
  'clock': 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  'download': 'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  'file-text': 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h8',
  'filter': 'M4 7h16M7 12h10m-7 5h4',
  'fingerprint': 'M12 20a6 6 0 0 0 6-6v-2a6 6 0 1 0-12 0m4 9a9 9 0 0 0 4-8v-1a2 2 0 0 0-4 0v1a6 6 0 0 1-4 5m14-2a10 10 0 0 0 1-4 9 9 0 1 0-18 0v2',
  'grid': 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  'home': 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm6 11v-6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6',
  'mail': 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 2 9 6 9-6',
  'map-pin': 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  'menu': 'M4 6h16M4 12h16M4 18h16',
  'more-horizontal': 'M5 12h.01m6.99 0h.01m6.99 0h.01',
  'pencil': 'm15 5 4 4M4 20l4-.8L20 7l-4-4L4.8 15.2 4 20Z',
  'plus': 'M12 5v14M5 12h14',
  'search': 'M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  'settings': 'M10 2h4l.6 2.7 2 .9L19 4.2l2.8 2.8-1.4 2.4.9 2L24 12l-2.7.6-.9 2 1.4 2.4-2.8 2.8-2.4-1.4-2 .9L14 22h-4l-.6-2.7-2-.9L5 19.8 2.2 17l1.4-2.4-.9-2L0 12l2.7-.6.9-2L2.2 7 5 4.2l2.4 1.4 2-.9L10 2Zm5 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  'shield': 'M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Zm-3-10 2 2 4-4',
  'sparkles': 'M12 3 14 9l6 3-6 2-2 6-2-6-6-2 6-3 2-6Zm7-1v4m-2-2h4M4 16v4m-2-2h4',
  'triangle-alert': 'M10.3 4 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01',
  'user': 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  'user-plus': 'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2m0-13h6m-3-3v6',
  'users': 'M15 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2m-1-17a4 4 0 0 1 0 7m4 10v-2a4 4 0 0 0-2.5-3.7',
  'wallet': 'M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 8h17a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-4a4 4 0 0 1 0-8h4Zm-4 4h.01',
  'x': 'm6 6 12 12M18 6 6 18',
  'upload': 'M12 15V3m-4 4 4-4 4 4M4 16v4h16v-4',
  'trash': 'M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
  'printer': 'M7 9V3h10v6M7 17H4v-7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v7h-3M7 14h10v7H7z',
  'eye': 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  'paperclip': 'm21 11-8.6 8.6a5 5 0 0 1-7-7L14 4a3.3 3.3 0 0 1 4.7 4.7L10 17.4a1.7 1.7 0 0 1-2.4-2.4l8-8',
  'user-x': 'M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2m0-14 5 5m0-5-5 5',
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path [attr.d]="path()" /></svg>`,
  styles: `:host { display: inline-grid; place-items: center; inline-size: 1em; block-size: 1em; flex: none; vertical-align: middle; } svg { inline-size: 100%; block-size: 100%; }`,
})
export class IconComponent {
  readonly name = input.required<string>();
  protected readonly path = computed(() => {
    const name = this.name();
    return icons[name === 'circle-check' ? 'check-circle' : name] ?? icons['circle-help'];
  });
}
