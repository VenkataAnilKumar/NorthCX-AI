ALTER TABLE "push_tokens" ALTER COLUMN "app" SET DEFAULT 'northcx';--> statement-breakpoint
-- The built-in tools, message tags and default provider were renamed. This gives rows saved before
-- the rename the new names, so old conversations and agents keep working. It changes whole ids and
-- known tags only, never other words in what someone wrote. Sign-in tables are left out: people
-- sign in again. A fresh database has no rows, so nothing runs there.
DO $$
DECLARE
  col record;
  current_table text;
  has_rows boolean;
  value text;
BEGIN
  FOR col IN
    SELECT c.table_name, c.column_name, c.data_type
    FROM information_schema.columns c
    JOIN information_schema.tables t USING (table_schema, table_name)
    WHERE c.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
      AND c.is_generated = 'NEVER'
      AND c.data_type IN ('text', 'character varying', 'jsonb')
      AND c.table_name NOT LIKE 'oidc\_%'
    ORDER BY c.table_name
  LOOP
    IF col.table_name IS DISTINCT FROM current_table THEN
      current_table := col.table_name;
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', col.table_name) INTO has_rows;
    END IF;
    CONTINUE WHEN NOT has_rows;

    -- Tags in message text
    value := format('regexp_replace(%I::text, ''(</?)lobe(-(?!a2ui)|Artifact|Thinking|Agents|FileLink|LocalFileLink|Link|A2ui)'', ''\1northcx\2'', ''g'')', col.column_name);
    value := format('replace(%s, ''urn:lobehub:'', ''urn:northcx:'')', value);

    IF col.data_type = 'jsonb' THEN
      value := format('regexp_replace(%s, ''"(?:lobehub|lobe)-(?!a2ui"|market"|oidc)([a-z0-9-]+(?:____[^"\\]*)?)"'', ''"northcx-\1"'', ''g'')', value);
      value := format('regexp_replace(%s, ''"identifier": "lobehub"'', ''"identifier": "northcx-app"'', ''g'')', value);
      value := format('regexp_replace(%s, ''"([A-Za-z]*[Pp]rovider(?:Id)?|source|connectionSource|type)": "lobehub"'', ''"\1": "northcx"'', ''g'')', value);
      IF col.column_name = 'plugins' THEN
        value := format('regexp_replace(%s, ''([[,] ?)"lobehub"'', ''\1"northcx-app"'', ''g'')', value);
      END IF;
    ELSIF col.column_name IN ('identifier', 'tool_identifier', 'tool_name', 'api_name', 'source', 'type', 'trigger') THEN
      value := format('regexp_replace(%s, ''^(?:lobehub|lobe)-(?!a2ui$)([a-z0-9-]+(?:____.*)?)$'', ''northcx-\1'')', value);
    ELSIF col.column_name LIKE '%provider%' OR col.column_name = 'app'
      OR (col.table_name = 'ai_providers' AND col.column_name = 'id') THEN
      value := format('regexp_replace(%s, ''^lobehub$'', ''northcx'')', value);
    ELSIF col.column_name = 'avatar' THEN
      value := format('regexp_replace(%s, ''^https://chat-cloud\.lobeobjects\.space/.*$'', ''/avatars/agents/support.png'')', value);
    END IF;

    EXECUTE format(
      'UPDATE public.%1$I SET %2$I = (%3$s)::%4$s WHERE %2$I::text LIKE ''%%lobe%%'' AND (%3$s) <> %2$I::text',
      col.table_name, col.column_name, value, col.data_type
    );
  END LOOP;
END $$;
