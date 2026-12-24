'use client';

import { Button, Flexbox, Input, toast } from '@lobehub/ui';
import type { NorthCXCosts, NorthCXModelPrice } from '@northcx/types';
import { type FormEvent, memo, useState } from 'react';

import { FilterSelect } from '@/northcx/shared/FilterSelect';
import { Field, FormError, Heading, Hint } from '@/northcx/shared/Form';
import { Table } from '@/northcx/shared/Table';

import { api } from './api';
import { modelName, priceOf } from './utils';

interface PricesProps {
  canChange: boolean;
  onChanged: () => Promise<unknown>;
  prices: NorthCXCosts['prices'];
}

const PriceForm = memo<
  Omit<PricesProps, 'canChange' | 'prices'> & { currency: string; of: NorthCXModelPrice }
>(({ currency, of: { model, price, source }, onChanged }) => {
  const [read, setRead] = useState(price?.inputPerMillion.toString() ?? '');
  const [written, setWritten] = useState(price?.outputPerMillion.toString() ?? '');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [inputPerMillion, outputPerMillion] = [priceOf(read), priceOf(written)];

  const run = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true);
    setFailure(undefined);
    try {
      await action();
      toast.success(done);
      onChanged().catch(() => {});
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typeof inputPerMillion !== 'number' || typeof outputPerMillion !== 'number')
      return setFailure('Write both prices like 0.25 or 3. Use 0 for a model that costs nothing.');
    run(() => api.savePrice({ inputPerMillion, model, outputPerMillion }), 'Saved.');
  };

  return (
    <Flexbox as={'form'} gap={16} onSubmit={submit}>
      <Field label={`A million tokens it reads, in ${currency}`}>
        <Input
          inputMode={'decimal'}
          maxLength={12}
          value={read}
          onChange={(e) => setRead(e.target.value)}
        />
      </Field>
      <Field
        hint={'Often called input and output on your provider’s price list.'}
        label={`A million tokens it writes, in ${currency}`}
      >
        <Input
          inputMode={'decimal'}
          maxLength={12}
          value={written}
          onChange={(e) => setWritten(e.target.value)}
        />
      </Field>
      <FormError>{failure}</FormError>
      <Flexbox horizontal gap={8}>
        <Button disabled={!read || !written} htmlType={'submit'} loading={saving}>
          Save price
        </Button>
        {source === 'app' && (
          <Button
            danger
            disabled={saving}
            onClick={() => run(() => api.removePrice(model), 'The price is removed.')}
          >
            Remove price
          </Button>
        )}
      </Flexbox>
    </Flexbox>
  );
});

export const Prices = memo<PricesProps>(
  ({ canChange, onChanged, prices: { currency, models } }) => {
    const [chosen, setChosen] = useState<string>();
    const current =
      models.find(({ model }) => model === chosen) ??
      models.find(({ counts }) => !counts) ??
      models[0];

    return (
      <Flexbox gap={16}>
        <Heading>What each model costs</Heading>
        {!current ? (
          <Hint>
            No AI provider is set up on this server, or it answers with the offline demo model,
            which costs nothing.
          </Hint>
        ) : (
          <>
            <Hint>
              NorthCX does not know your provider’s prices, so enter them from its price list and
              change them when it does. A new price counts from the next answer.
            </Hint>
            <Table
              columns={['Model', 'Reads', 'Writes']}
              name={'What each model costs, for a million tokens'}
              rows={models.map(({ model, price }) => ({
                key: model,
                values: [
                  modelName(model),
                  price ? `${price.inputPerMillion} ${price.currency}` : 'No price',
                  price ? `${price.outputPerMillion} ${price.currency}` : 'No price',
                ],
              }))}
            />
            {canChange && (
              <>
                <FilterSelect
                  name={'Model to set a price for'}
                  options={models.map(({ model }) => ({ label: modelName(model), value: model }))}
                  value={current.model}
                  onChange={(value) => setChosen(String(value))}
                />
                <PriceForm
                  currency={currency}
                  key={`${current.model} ${JSON.stringify(current.price)}`}
                  of={current}
                  onChanged={onChanged}
                />
              </>
            )}
          </>
        )}
      </Flexbox>
    );
  },
);
