import test from "node:test"
import assert from "node:assert/strict"
import { QuarkClient } from "./util"

test("Quark transcoding address returns a public signed URL without Cookie headers", async () => {
  const originalFetch = globalThis.fetch
  let requestedUrl = ""
  let requestedBody = ""
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requestedUrl = String(input)
    requestedBody = String(init?.body || "")
    return new Response(
      JSON.stringify({
        status: 200,
        code: 0,
        data: {
          default_resolution: "high",
          video_list: [
            { resolution: "low", video_info: { url: "https://video/low" } },
            {
              resolution: "high",
              video_info: { url: "https://video/high" },
            },
          ],
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )
  }) as typeof fetch

  try {
    const client = new QuarkClient({
      variant: "Quark",
      cookie: "sid=secret",
      use_transcoding_address: true,
    })
    const result = await client.getDownloadUrl("fid-1", "movie.mp4", true)

    assert.match(requestedUrl, /^https:\/\/drive\.quark\.cn\/1\/clouddrive/)\n    assert.match(requestedUrl, /\/file\/v2\/play\/project/)
    assert.deepEqual(JSON.parse(requestedBody), {
      fid: "fid-1",
      resolutions: "low,normal,high,super,2k,4k",
      supports: "fmp4_av,m3u8,dolby_vision",
    })
    assert.equal(result.url, "https://video/high")
    assert.deepEqual(result.headers, {})
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("UC keeps using the authenticated original download URL", async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = (async () =>
    new Response(
      JSON.stringify({
        status: 200,
        code: 0,
        data: [{ download_url: "https://download/original" }],
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as typeof fetch

  try {
    const client = new QuarkClient({
      variant: "UC",
      cookie: "sid=secret",
      use_transcoding_address: true,
    })
    const result = await client.getDownloadUrl("fid-2", "movie.mp4", true)

    assert.equal(result.url, "https://download/original")
    assert.equal(result.headers.Cookie, "sid=secret")
  } finally {
    globalThis.fetch = originalFetch
  }
})
