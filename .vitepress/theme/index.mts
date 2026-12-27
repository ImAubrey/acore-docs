// Given from https://vitepress.dev/guide/extending-default-theme

import DefaultTheme from "vitepress/theme"

import "./style/index.css"

import mediumZoom from "medium-zoom"
import { onMounted, watch, nextTick } from "vue"
import { useRoute } from "vitepress"

import { h } from "vue"
import TranslationNotice from "./components/TranslationNotice.vue"
import PageContributors from "./components/PageContributors.vue"
import BackToTop from "./components/BackToTop.vue"
import MermaidZoom from "./components/MermaidZoom.vue"

export default {
  extends: DefaultTheme,

  setup() {
    const route = useRoute()
    // Keep bookmarks from the former single-page routing reference working.
    const followRuleBookmark = () => {
      if (!location.hash || !/\/config\/routing(?:\.html)?\/?$/.test(location.pathname)) return
      let id: string
      try {
        id = decodeURIComponent(location.hash.slice(1))
      } catch {
        return
      }
      const links = document.querySelectorAll<HTMLAnchorElement>("main a[data-rule-link]")
      for (const link of links) {
        if (link.id === id || link.dataset.previousId === id) {
          location.replace(link.href)
          return
        }
      }
    }
    const initZoom = () => {
      // mediumZoom('[data-zoomable]', { background: 'var(--vp-c-bg)' }); // default
      mediumZoom(".main img", { background: "var(--vp-c-bg)" }) // Enable this feature for all images unless {data-zoomable} is explicitly added.
    }
    onMounted(() => {
      followRuleBookmark()
      initZoom()
    })
    watch(
      () => route.path,
      () => nextTick(() => {
        followRuleBookmark()
        initZoom()
      })
    )
  },

  Layout() {
    return h(DefaultTheme.Layout, null, {
      "doc-before": () => h(TranslationNotice),
      "doc-after": () => h(PageContributors),
      "layout-bottom": () => [h(BackToTop), h(MermaidZoom)]
    })
  }
}
