// The presentation primitives the app shell renders. These four arrived from a
// shared design-system package during the migration and were inlined, because
// this repository publishes no libraries; this barrel is what keeps their call
// sites importing one path rather than four.
//
export { HighlightText, highlightText } from "./highlight-text";
export { SearchComponent } from "./search-component";
export { ScrollToTop } from "./scroll-to-top";
export { ThemeToggle } from "./theme-toggle";
