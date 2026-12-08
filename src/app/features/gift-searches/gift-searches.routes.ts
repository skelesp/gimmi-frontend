import { Routes } from '@angular/router';
import { modalsClosedGuard } from '../../shared/guards/modals-closed-guard';
import { authGuard } from '../users/guards/auth-guard';
import { GiftSearchPage } from './components/gift-search-page/gift-search-page';
import { NewGiftSearch } from './components/new-gift-search/new-gift-search';

// `/gifts` itself is the Cadeau planner (sc-3592).
export const routes: Routes = [
  { path: 'new', title: 'Nieuwe zoektocht', component: NewGiftSearch, canActivate: [authGuard, modalsClosedGuard] },
  { path: ':giftSearchId', title: 'Zoektocht', component: GiftSearchPage, canActivate: [authGuard, modalsClosedGuard] }
];
