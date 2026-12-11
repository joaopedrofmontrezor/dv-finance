CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"description" text NOT NULL,
	"category_id" uuid,
	"nature" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"source" text NOT NULL,
	"merchant_raw" text,
	"merchant_normalized" text,
	"card_name" text,
	"recurring_rule_id" uuid,
	"recurrence_key" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_recurrence_key_unique" UNIQUE("recurrence_key"),
	CONSTRAINT "transactions_type_check" CHECK ("transactions"."type" in ('income', 'expense')),
	CONSTRAINT "transactions_amount_positive_check" CHECK ("transactions"."amount_cents" > 0),
	CONSTRAINT "transactions_source_check" CHECK ("transactions"."source" in ('manual', 'apple_pay', 'recurring')),
	CONSTRAINT "transactions_nature_check" CHECK (("transactions"."type" = 'expense' and "transactions"."nature" in ('fixed', 'variable')) or ("transactions"."type" = 'income' and "transactions"."nature" is null)),
	CONSTRAINT "transactions_description_trimmed_check" CHECK ("transactions"."description" = btrim("transactions"."description") and "transactions"."description" <> '')
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transactions_user_occurred_at_idx" ON "transactions" USING btree ("user_id","occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "transactions_user_merchant_occurred_at_idx" ON "transactions" USING btree ("user_id","merchant_normalized","occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "transactions_user_category_idx" ON "transactions" USING btree ("user_id","category_id");