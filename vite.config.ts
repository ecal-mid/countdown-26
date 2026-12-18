import { defineConfig, type Plugin } from "vite"
import { globSync, cpSync, existsSync, statSync } from "node:fs"
import { dirname, resolve } from "node:path"

// Every sketches/<name>/index.html is a page (folders starting with "_" are skipped).
// Only relevant for `vite build` — the dev server serves any html file anyway.
function findSketchPages() {
    return globSync("sketches/*/index.html")
        .map(p => p.replaceAll("\\", "/"))
        .filter(p => !p.split("/")[1].startsWith("_"))
}

// Sketches load files at runtime, e.g. fetch("assets/loop.mp3") or img.src = "./crab.png",
// which Vite can't detect. Copy every file of each sketch folder into the build unchanged
// (wherever it sits: assets/, another subfolder or next to index.html), except the page
// and code that Vite already bundled.
const notCopied = /(^|\/)(index\.html|package\.json|node_modules|\.[^/]*)$|\.(m?[jt]sx?|css)$/
function copySketchAssets(pages: string[]): Plugin {
    return {
        name: "copy-sketch-assets",
        apply: "build",
        closeBundle() {
            for (const page of pages) {
                const dir = dirname(page)
                cpSync(dir, `dist/${dir}`, {
                    recursive: true,
                    filter: src => src === dir || !notCopied.test(src.replaceAll("\\", "/")),
                })
            }
        },
    }
}

// Unknown page urls (e.g. a typo in a sketch name) get a 404 page listing the existing sketches.
// Without this the main page would be served for every unknown url, which then
// loads itself in its own iframes over and over.
function notFoundPage(): Plugin {
    const middleware = (root: string) =>
        (req: { url?: string, headers: { accept?: string } }, res: import("node:http").ServerResponse, next: () => void) => {
            const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname)
            const wantsPage = req.headers.accept?.includes("text/html")
            if (!wantsPage)
                return next()

            const file = resolve(root, "." + pathname)
            if (existsSync(file) && statSync(file).isDirectory()) {
                // "/sketches/foo" -> "/sketches/foo/", so relative paths like "assets/x.mp3" work
                if (!pathname.endsWith("/") && existsSync(resolve(file, "index.html"))) {
                    res.statusCode = 301
                    res.setHeader("Location", pathname + "/")
                    return res.end()
                }
                if (existsSync(resolve(file, "index.html")))
                    return next()
            }
            else if (existsSync(file))
                return next()

            const links = findSketchPages()
                .map(p => dirname(p))
                .sort()
                .map(dir => `<li><a href="/${dir}/">${dir}/</a></li>`)
                .join("")
            res.statusCode = 404
            res.setHeader("Content-Type", "text/html")
            res.end(`<!DOCTYPE html><meta charset="utf-8"><title>Not found</title>
<body style="font-family: Helvetica, Arial, sans-serif; padding: 2rem">
<h1>Not found: ${pathname.replace(/[<>&"]/g, "")}</h1>
<p><a href="/">Sequence</a></p>
<p>Sketches:</p><ul>${links}</ul>`)
        }

    return {
        name: "not-found-page",
        // run after Vite resolved "/dir/" to "/dir/index.html", before it serves the html
        configureServer: server => () => server.middlewares.use(middleware(server.config.root)),
        configurePreviewServer: server => () => server.middlewares.use(middleware(server.config.build.outDir)),
    }
}

const sketchPages = findSketchPages()

export default defineConfig({
    base: "./",
    appType: "mpa", // no single-page-app fallback: unknown urls are 404s
    build: {
        target: "esnext", // sketches use top-level await
        rolldownOptions: {
            input: {
                main: resolve("index.html"),
                ...Object.fromEntries(sketchPages.map(p => [dirname(p), resolve(p)])),
            },
        },
    },
    plugins: [copySketchAssets(sketchPages), notFoundPage()],
})
