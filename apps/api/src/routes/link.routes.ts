import { Router } from "express";
import { transferRefSchema } from "@babki/shared";
import type { ServiceContext } from "../context";
import * as linkService from "../services/link.service";
import * as transferService from "../services/transfer.service";
import { parseBody } from "../validation";

// EP-18 … EP-20: the member page and the two actions a link may take. No session: the token in the
// path is the only credential and the cookie is ignored (CD-09). A link may only report its own
// outgoing transfer and confirm its own incoming one — nothing else (BR-39).
export function linkRouter(ctx: ServiceContext): Router {
  const router = Router();

  router.get("/:token", async (req, res) => {
    res.json(await linkService.getMemberPage(ctx, req.params.token));
  });

  // EP-19 (US-054): the payer reports their own outgoing transfer as paid.
  router.post("/:token/report-paid", async (req, res) => {
    const ref = parseBody(transferRefSchema, req.body);
    res.json(await transferService.reportPaidViaLink(ctx, req.params.token, ref));
  });

  // EP-20 (US-058): the receiver confirms their own incoming transfer.
  router.post("/:token/confirm", async (req, res) => {
    const ref = parseBody(transferRefSchema, req.body);
    res.json(await transferService.confirmViaLink(ctx, req.params.token, ref));
  });

  return router;
}
