import { JSONRPCServer } from "json-rpc-2.0";
import express from "express";
import bodyParser from "body-parser";

const app = express();
app.use(bodyParser.json());

const server = new JSONRPCServer();
app.post("/", (req, res) => {
  const jsonRPCRequest = req.body;
  server.receive(jsonRPCRequest).then((jsonRPCResponse) => {
    if (jsonRPCResponse) {
      res.json(jsonRPCResponse);
    } else {
      res.sendStatus(204);
    }
  });
});
server.addMethod("resolve_foreign_call", async (params) => {
  if (params[0].function !== "getSqrt") {
    throw Error("Unexpected foreign call");
  }
  const values = params[0].inputs[0].map((field) => {
    console.log(field);
    return `${Math.sqrt(parseInt(field, 16))}`;
  });
  return { values: [values] };
});

app.listen(5555);
