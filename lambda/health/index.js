exports.handler = async () => ({
  statusCode: 200,
  headers: {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
  },
  body: JSON.stringify({
    ok: true,
    service: "finpilot-api",
    version: process.env.APP_VERSION || "0.1.0",
    ts: new Date().toISOString(),
  }),
});
