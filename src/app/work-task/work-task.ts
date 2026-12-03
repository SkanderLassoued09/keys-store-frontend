import { confirmDelete } from '@/core/confirm-delete';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { WorkTask, WorkTaskStatus } from '@/layout/service/work-task.service';
import * as EmployeeActions from '../store/employee-store/emloyee.actions';
import * as EmployeeSelectors from '../store/employee-store/employee.selectors';
import * as TaskActions from '../store/work-task-store/work-task.actions';
import * as TaskSelectors from '../store/work-task-store/work-task.selectors';

@Component({
    selector: 'app-work-task',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, ButtonModule, InputTextModule, SelectModule, TagModule, ToastModule, ConfirmDialogModule],
    providers: [ConfirmationService],
    templateUrl: './work-task.html',
    styleUrl: './work-task.scss'
})
export class WorkTaskPage implements OnInit {
    private readonly store = inject(Store);
    private readonly actions$ = inject(Actions);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly destroyRef = inject(DestroyRef);

    // Kanban columns, in left→right order used by the move buttons.
    readonly columns: { status: WorkTaskStatus; label: string }[] = [
        { status: 'TODO', label: 'À faire' },
        { status: 'IN_PROGRESS', label: 'En cours' },
        { status: 'DONE', label: 'Terminé' },
        { status: 'CANCELLED', label: 'Annulé' }
    ];

    allTasks: WorkTask[] = [];
    loading$ = this.store.select(TaskSelectors.selectTaskLoading);
    saving$ = this.store.select(TaskSelectors.selectTaskSaving);
    employees$ = this.store.select(EmployeeSelectors.selectEmployeeDropdown);

    taskForm = new FormGroup({
        title: new FormControl('', Validators.required),
        employee: new FormControl<string | null>(null)
    });

    ngOnInit(): void {
        this.store.dispatch(TaskActions.loadTasks());
        this.store.dispatch(EmployeeActions.loadEmployee());

        this.store
            .select(TaskSelectors.selectAllTasks)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((tasks) => (this.allTasks = tasks));

        this.actions$.pipe(ofType(TaskActions.createTaskSuccess), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.taskForm.reset({ title: '', employee: this.taskForm.value.employee ?? null }));
    }

    tasksFor(status: WorkTaskStatus): WorkTask[] {
        return this.allTasks.filter((t) => t.status === status);
    }

    // Move a card one column left/right through the status order.
    moveTask(task: WorkTask, direction: -1 | 1): void {
        const order = this.columns.map((c) => c.status);
        const idx = order.indexOf(task.status);
        const next = order[idx + direction];
        if (!next || !task._id) return;
        this.store.dispatch(TaskActions.updateTask({ id: task._id, payload: { status: next } }));
    }

    canMove(task: WorkTask, direction: -1 | 1): boolean {
        const order = this.columns.map((c) => c.status);
        const idx = order.indexOf(task.status);
        return !!order[idx + direction];
    }

    save(): void {
        this.taskForm.markAllAsTouched();
        const title = (this.taskForm.value.title ?? '').trim();
        if (!title) return;
        this.store.dispatch(TaskActions.createTask({ payload: { title, status: 'TODO', priority: 'medium', employee: this.taskForm.value.employee || undefined } }));
    }

    editingId: string | null = null;

    // Inline title edit: Enter or leaving the field saves, Échap cancels.
    commitTitle(task: WorkTask, value: string): void {
        if (this.editingId !== task._id) return;
        this.editingId = null;
        const title = (value ?? '').trim();
        if (!title || title === task.title || !task._id) return;
        this.store.dispatch(TaskActions.updateTask({ id: task._id, payload: { title } }));
    }

    remove(task: WorkTask): void {
        if (!task._id) return;
        confirmDelete(this.confirmationService, () => this.store.dispatch(TaskActions.deleteTask({ id: task._id as string })), `la tâche « ${task.title} »`);
    }

    displayEmployee(employee: any): string {
        if (!employee || typeof employee === 'string') return '—';
        return `${employee.firstName ?? ''} ${employee.lastName ?? ''}`.trim() || '—';
    }

    prioritySeverity(priority: string | undefined): 'danger' | 'warn' | 'secondary' {
        if (priority === 'high') return 'danger';
        if (priority === 'medium') return 'warn';
        return 'secondary';
    }

    private refId(value: any): string | null {
        if (!value) return null;
        if (typeof value === 'string') return value;
        return typeof value._id === 'string' ? value._id : null;
    }
}
