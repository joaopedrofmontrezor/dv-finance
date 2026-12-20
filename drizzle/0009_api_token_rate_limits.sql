CREATE TABLE "api_token_rate_limits" (
	"token_id" uuid PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "api_token_rate_limits_count_check" CHECK ("api_token_rate_limits"."count" > 0)
);
--> statement-breakpoint
ALTER TABLE "api_token_rate_limits" ADD CONSTRAINT "api_token_rate_limits_token_id_api_tokens_id_fk" FOREIGN KEY ("token_id") REFERENCES "public"."api_tokens"("id") ON DELETE cascade ON UPDATE no action;