import { ConfirmationService } from 'primeng/api';

/**
 * The one delete-confirmation pop-up used across the app. Every delete button
 * goes through this before the DELETE request is sent. The calling component
 * must provide ConfirmationService and render a <p-confirmDialog />.
 */
export function confirmDelete(confirmation: ConfirmationService, accept: () => void, detail?: string): void {
    confirmation.confirm({
        header: 'Confirmer la suppression',
        message: detail ? `Êtes-vous sûr de vouloir supprimer ${detail} ?` : 'Êtes-vous sûr de vouloir supprimer cet élément ?',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Supprimer',
        rejectLabel: 'Annuler',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-text',
        accept
    });
}
