import { Routes } from '@angular/router';
import { modalsClosedGuard } from '../../shared/guards/modals-closed-guard';
import { authGuard } from '../users/guards/auth-guard';
import { GiftPlanner } from './components/gift-planner/gift-planner';
import { GiftSearchPage } from './components/gift-search-page/gift-search-page';
import { NewGiftSearch } from './components/new-gift-search/new-gift-search';

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'Cadeau planner', component: GiftPlanner, canActivate: [authGuard, modalsClosedGuard] },
  { path: 'new', title: 'Nieuwe zoektocht', component: NewGiftSearch, canActivate: [authGuard, modalsClosedGuard] },
  { path: ':giftSearchId', title: 'Zoektocht', component: GiftSearchPage, canActivate: [authGuard, modalsClosedGuard] }
];
