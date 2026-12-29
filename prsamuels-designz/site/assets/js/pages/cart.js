import { cartList } from '../ui/cart.js';

export default function cart() { cartList(document.querySelector('[data-cart]'), { page: true }); }
