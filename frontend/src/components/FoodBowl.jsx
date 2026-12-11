/**
 * Interactive cat food bowl with floating food bubble when stock > 0
 * and smooth kibble pouring animation on click.
 */
export function FoodBowl({ foodStock, isPouring, isEating = false, onClickBowl }) {
  const hasFood = foodStock > 0;

  return (
    <div className="food-bowl-area">
      <button
        type="button"
        className={`food-bowl-btn ${hasFood ? 'has-food' : ''} ${isPouring ? 'is-pouring' : ''}`}
        onClick={onClickBowl}
        aria-label={
          hasFood
            ? `Berikan makanan kucing, stok ${foodStock} porsi`
            : 'Kotak makanan kucing kosong, isi form harian untuk mendapatkan makanan'
        }
      >
        {/* Floating food bubble when user has earned cat food */}
        {hasFood && !isPouring && (
          <span className="food-float-bubble" aria-hidden="true">
            <svg width="24" height="20" viewBox="0 0 28 24" fill="none">
              <circle cx="9" cy="14" r="3.2" fill="#9A6633" />
              <circle cx="15" cy="10" r="3.2" fill="#B57A45" />
              <circle cx="20" cy="14" r="3.2" fill="#7D4F24" />
              <circle cx="14" cy="16" r="2.8" fill="#8C592B" />
            </svg>
          </span>
        )}

        {/* Pouring pouch + falling kibble granules animation */}
        {isPouring && (
          <span className="pour-anim-wrap" aria-hidden="true">
            <svg className="pour-pouch-svg" width="38" height="34" viewBox="0 0 40 36" fill="none">
              <g transform="rotate(-38 20 18)">
                <rect x="8" y="6" width="22" height="24" rx="4" fill="#9A6633" stroke="#5C3826" strokeWidth="1.6" />
                <rect x="11" y="13" width="16" height="9" rx="2" fill="#FDE7D9" />
                <circle cx="19" cy="17.5" r="2.5" fill="#9A6633" />
              </g>
            </svg>
            <span className="pour-kibble k1" />
            <span className="pour-kibble k2" />
            <span className="pour-kibble k3" />
            <span className="pour-kibble k4" />
          </span>
        )}

        {/* Food bowl SVG */}
        <svg className="food-bowl-svg" width="66" height="40" viewBox="0 0 66 40" fill="none" aria-hidden="true">
          <ellipse cx="33" cy="34" rx="28" ry="4.5" fill="rgba(74, 46, 32, 0.18)" />
          {/* Kibble pile inside bowl when pouring, eating, or has stock */}
          {(hasFood || isPouring || isEating) && (
            <g>
              <ellipse cx="33" cy="17" rx="18" ry="6" fill="#9A6633" />
              <circle cx="25" cy="16" r="2.4" fill="#7A4C22" />
              <circle cx="33" cy="14" r="2.6" fill="#B67B43" />
              <circle cx="40" cy="16" r="2.4" fill="#7A4C22" />
              <circle cx="30" cy="18" r="2.3" fill="#6B401B" />
            </g>
          )}
          <path d="M10 18C10 18 14 34 33 34C52 34 56 18 56 18H10Z" fill="#C9734F" stroke="#5C3826" strokeWidth="1.8" />
          <ellipse cx="33" cy="18" rx="23" ry="5.5" fill="none" stroke="#5C3826" strokeWidth="1.8" />
          {/* Cute paw print on bowl */}
          <circle cx="33" cy="27" r="2.3" fill="#FFF3EC" />
          <circle cx="29.5" cy="24.2" r="1.1" fill="#FFF3EC" />
          <circle cx="33" cy="23.4" r="1.1" fill="#FFF3EC" />
          <circle cx="36.5" cy="24.2" r="1.1" fill="#FFF3EC" />
        </svg>

        <span className="food-stock-pill">Makanan: {foodStock}</span>
      </button>
    </div>
  );
}
