import { DataTableComponent } from '../../shared/ui/ui-data-table';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../../shared/icon.component';
import { ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent } from '../../shared/ui/ui-primitives';

import { Employee, EmployeeDocument, EmployeeStore } from '../employee.store';
import { EmployeeFieldOptions, MAX_DOCUMENT_BYTES, readFileAsDataUrl } from './employee-fields';
import { formatDate } from '../../core/date-format';

const ACCEPTED = ['image/png', 'image/jpeg', 'application/pdf'];

/** Employee Master → Documents (figure 22): file number, document rows, attach, show, print, remove, approve ESS uploads. */
@Component({
  selector: 'app-employee-documents',
  imports: [IconComponent, ButtonDirective, ControlDirective, DialogDirective, PanelDirective, StatusComponent, DataTableComponent],
  templateUrl: './employee-documents.component.html',
  styleUrl: './employee-master.css',
})
export class EmployeeDocumentsComponent {
  private readonly store = inject(EmployeeStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly fieldOptions = inject(EmployeeFieldOptions);
  private readonly previewDialog = viewChild<ElementRef<HTMLDialogElement>>('previewDialog');
  private readonly removeDialog = viewChild<ElementRef<HTMLDialogElement>>('removeDialog');

  readonly employee = input.required<Employee>();
  readonly today = input.required<string>();
  readonly saved = output<string>();

  readonly formatDate = formatDate;
  readonly documents = computed(() => this.employee().documents ?? []);
  readonly pendingCount = computed(() => this.documents().filter(doc => doc.pendingApproval).length);
  readonly documentTypes = computed(() => {
    this.employee();
    return this.fieldOptions.options({ key: 'documentType', label: 'Document type', type: 'select', source: 'DocumentType' });
  });

  readonly fileNo = signal('');
  readonly editingFileNo = signal(false);
  readonly particulars = signal('');
  readonly addError = signal('');
  readonly pendingFile = signal<File | null>(null);
  readonly preview = signal<EmployeeDocument | null>(null);
  readonly removing = signal<EmployeeDocument | null>(null);

  editFileNo(): void {
    this.fileNo.set(this.employee().documentFileNo ?? '');
    this.editingFileNo.set(true);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLInputElement>('#document-file-no')?.focus(), { injector: this.injector });
  }

  saveFileNo(): void {
    this.store.updateEmployee(this.employee().id, { documentFileNo: this.fileNo().trim().slice(0, 32) });
    this.editingFileNo.set(false);
    this.saved.emit('File number saved.');
  }

  choose(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    this.addError.set('');
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) { this.addError.set('Choose a JPG, PNG or PDF file.'); return; }
    if (file.size > MAX_DOCUMENT_BYTES) { this.addError.set('Choose a file under 1 MB. Browser storage holds a limited amount.'); return; }
    this.pendingFile.set(file);
  }

  async addDocument(): Promise<void> {
    const particulars = this.particulars().trim();
    if (!particulars) {
      this.addError.set('Select or enter the document particulars.');
      this.host.nativeElement.querySelector<HTMLElement>('#document-particulars')?.focus();
      return;
    }
    const file = this.pendingFile();
    const document: EmployeeDocument = {
      id: `DOC-${Date.now().toString(36)}`,
      particulars,
      fileName: file?.name ?? '',
      fileType: file?.type ?? '',
      dataUrl: file ? await readFileAsDataUrl(file) : '',
      uploadedOn: this.today(),
    };
    this.store.updateEmployee(this.employee().id, { documents: [...this.documents(), document] });
    this.particulars.set('');
    const field = this.host.nativeElement.querySelector<HTMLInputElement>('#document-particulars');
    if (field) field.value = '';
    this.pendingFile.set(null);
    this.addError.set('');
    this.saved.emit(`${particulars} added.`);
  }

  async attach(document: EmployeeDocument, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!ACCEPTED.includes(file.type) || file.size > MAX_DOCUMENT_BYTES) {
      this.saved.emit('Choose a JPG, PNG or PDF file under 1 MB.');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    this.replace({ ...document, fileName: file.name, fileType: file.type, dataUrl, uploadedOn: this.today() });
    this.saved.emit(`File attached to ${document.particulars}.`);
  }

  approve(document: EmployeeDocument): void {
    this.replace({ ...document, pendingApproval: false });
    this.saved.emit(`${document.particulars} approved.`);
  }

  show(document: EmployeeDocument): void {
    this.preview.set(document);
    this.previewDialog()?.nativeElement.showModal();
  }

  closePreview(): void {
    this.previewDialog()?.nativeElement.close();
  }

  /** Images print from a blank window; PDFs open in the browser viewer, which has its own Print button. */
  async print(document: EmployeeDocument): Promise<void> {
    const url = URL.createObjectURL(await (await fetch(document.dataUrl)).blob());
    const view = window.open(this.isImage(document) ? '' : url, '_blank');
    if (view && this.isImage(document)) {
      const image = Object.assign(view.document.createElement('img'), { src: url, alt: document.particulars });
      image.style.maxWidth = '100%';
      image.onload = () => view.print();
      view.document.title = document.particulars;
      view.document.body.appendChild(image);
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  confirmRemove(document: EmployeeDocument): void {
    this.removing.set(document);
    this.removeDialog()?.nativeElement.showModal();
  }

  closeRemove(): void {
    this.removeDialog()?.nativeElement.close();
  }

  remove(): void {
    const document = this.removing();
    if (!document) return;
    this.store.updateEmployee(this.employee().id, { documents: this.documents().filter(item => item.id !== document.id) });
    this.closeRemove();
    this.saved.emit(`${document.particulars} removed.`);
  }

  isImage(document: EmployeeDocument): boolean {
    return document.dataUrl.startsWith('data:image/');
  }

  private replace(document: EmployeeDocument): void {
    this.store.updateEmployee(this.employee().id, { documents: this.documents().map(item => item.id === document.id ? document : item) });
  }
}
