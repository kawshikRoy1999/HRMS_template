import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, Renderer2, RendererStyleFlags2, afterRenderEffect, inject, input } from '@angular/core';

let nextTooltipId = 0;

@Directive({
  selector: '[appTooltip]',
  host: {
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'leave()',
    '(focus)': 'focus()',
    '(blur)': 'blur()',
    '(click)': 'hide()',
  },
})
export class TooltipDirective {
  readonly appTooltip = input.required<string>();
  private readonly anchor = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  private readonly id = `hrms-tooltip-${++nextTooltipId}`;
  private tooltip?: HTMLElement;
  private timer?: ReturnType<typeof setTimeout>;
  private hovered = false;
  private focused = false;
  private cleanup: (() => void)[] = [];

  constructor() {
    afterRenderEffect(() => {
      const text = this.appTooltip().trim();
      if (!text) {
        this.removeTooltip();
        return;
      }
      if (!this.tooltip) this.createTooltip();
      this.renderer.setProperty(this.tooltip, 'textContent', text);
      const descriptions = this.descriptions();
      if (!descriptions.includes(this.id)) {
        this.renderer.setAttribute(this.anchor, 'aria-describedby', [...descriptions, this.id].join(' '));
      }
      if (this.tooltip?.matches(':popover-open')) this.position();
    });
    inject(DestroyRef).onDestroy(() => this.removeTooltip());
  }

  protected enter(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    this.hovered = true;
    this.schedule(true, 300);
  }

  protected leave(): void {
    this.hovered = false;
    if (!this.focused) this.schedule(false, 150);
  }

  protected focus(): void {
    this.focused = this.anchor.matches(':focus-visible');
    if (this.focused) this.schedule(true, 0);
  }

  protected blur(): void {
    this.focused = false;
    if (!this.hovered) this.hide();
  }

  private createTooltip(): void {
    const tooltip: HTMLElement = this.renderer.createElement('span');
    this.renderer.setAttribute(tooltip, 'id', this.id);
    this.renderer.setAttribute(tooltip, 'role', 'tooltip');
    this.renderer.setAttribute(tooltip, 'popover', 'manual');
    this.renderer.addClass(tooltip, 'ui-tooltip');
    this.renderer.appendChild(this.anchor.parentNode, tooltip);
    this.tooltip = tooltip;
  }

  private descriptions(): string[] {
    return (this.anchor.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
  }

  private schedule(show: boolean, delay: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => show ? this.show() : this.hide(), delay);
  }

  private show(): void {
    const tooltip = this.tooltip;
    const view = this.doc.defaultView;
    if (!tooltip?.showPopover || !view || !tooltip.isConnected || tooltip.matches(':popover-open') || this.anchor.matches(':disabled')) return;
    tooltip.showPopover();
    this.position();
    this.cleanup = [
      this.renderer.listen(tooltip, 'pointerenter', () => clearTimeout(this.timer)),
      this.renderer.listen(tooltip, 'pointerleave', () => {
        if (!this.focused && !this.hovered) this.schedule(false, 150);
      }),
      this.renderer.listen(this.doc, 'keydown', (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        this.hide();
      }, { capture: true }),
      this.renderer.listen(view, 'resize', () => this.position()),
      this.renderer.listen(view, 'scroll', () => this.hide(), { capture: true }),
    ];
  }

  private position(): void {
    const tooltip = this.tooltip;
    if (!tooltip) return;
    const anchor = this.anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = tooltip;
    const { clientWidth, clientHeight } = this.doc.documentElement;
    const gutter = 8;
    const above = anchor.top - height - gutter;
    const below = anchor.bottom + gutter;
    const top = above >= gutter || below + height > clientHeight - gutter;
    const left = Math.min(Math.max(gutter, anchor.left + (anchor.width - width) / 2), clientWidth - width - gutter);
    const y = Math.max(gutter, Math.min(top ? above : below, clientHeight - height - gutter));
    this.renderer.setStyle(tooltip, 'left', `${left}px`);
    this.renderer.setStyle(tooltip, 'top', `${y}px`);
    this.renderer.setStyle(tooltip, '--tooltip-anchor', `${anchor.left + anchor.width / 2 - left}px`, RendererStyleFlags2.DashCase);
    this.renderer.setAttribute(tooltip, 'data-side', top ? 'top' : 'bottom');
  }

  protected hide(): void {
    clearTimeout(this.timer);
    this.tooltip?.hidePopover?.();
    this.cleanup.forEach(dispose => dispose());
    this.cleanup = [];
  }

  private removeTooltip(): void {
    this.hide();
    if (!this.tooltip) return;
    if (this.tooltip.parentNode) this.renderer.removeChild(this.tooltip.parentNode, this.tooltip);
    this.tooltip = undefined;
    const descriptions = this.descriptions().filter(id => id !== this.id);
    if (descriptions.length) this.renderer.setAttribute(this.anchor, 'aria-describedby', descriptions.join(' '));
    else this.renderer.removeAttribute(this.anchor, 'aria-describedby');
  }
}
