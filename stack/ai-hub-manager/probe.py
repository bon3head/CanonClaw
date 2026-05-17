import httpx
import asyncio
async def f():
    async with httpx.AsyncClient(base_url='http://127.0.0.1:8081') as c:
        try:
            r = await c.get('/api/v1/health/snapshot')
            print(f'STATUS_127: {r.status_code}')
        except Exception as e:
            print(f'ERROR_127: {e}')
    async with httpx.AsyncClient(base_url='http://localhost:8081') as c:
        try:
            r = await c.get('/api/v1/health/snapshot')
            print(f'STATUS_LOC: {r.status_code}')
        except Exception as e:
            print(f'ERROR_LOC: {e}')
asyncio.run(f())
