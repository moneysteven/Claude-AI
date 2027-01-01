import { arrive } from '../ui/arrive.js';
import { cartList } from '../ui/cart.js';

export default function cart() {
  const root = document.querySelector('[data-cart]');
  cartList(root, { page: true });
  root.querySelectorAll('.lines > li').forEach((li) => li.getAnimations().forEach((a) => a.cancel())); // one entrance, not two
  arrive(root.querySelectorAll('.lines > li, .cart-empty, .cart-foot'));
}
