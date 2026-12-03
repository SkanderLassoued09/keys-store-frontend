import { Component } from '@angular/core';
import { ArticleReturn } from './article-return';

// /pages/retours: the returns table only (returns are created from the shop POS).
@Component({
    selector: 'app-returns-page',
    standalone: true,
    imports: [ArticleReturn],
    template: `<div class="card"><app-article-return mode="table" /></div>`
})
export class ReturnsPage {}
