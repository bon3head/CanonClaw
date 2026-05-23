import sys
import os
from unittest.mock import MagicMock, patch
import numpy as np

# Mocking the heavy model before importing MemoryManager
mock_emb = MagicMock()
mock_emb.DEFAULT_MODEL = 'bge-m3'
DENSE_DIM = 1024
# Stable random for deterministic test
np.random.seed(42)
mock_emb.embed.return_value = (np.random.rand(DENSE_DIM).tolist(), {101: 0.9})
mock_emb.embed_batch.side_effect = lambda texts: [(np.random.rand(DENSE_DIM).tolist(), {i: 0.9}) for i in range(len(texts))]
mock_emb.sparse_to_lists.side_effect = lambda d: (list(d.keys()), list(d.values()))

sys.path.append('.')
with patch('src.memory.manager.Embedder', return_value=mock_emb):
    from src.memory.manager import MemoryManager

    def verify():
        print('Initializing MemoryManager...')
        # Point to the services running in WSL
        mgr = MemoryManager(
            qdrant_url="http://localhost:6333",
            redis_url="redis://localhost:6379",
            collection='verification_vault'
        )
        
        secret_fact = 'The secret code for the Antonio Project is: GOLDEN_CLAW_2026'
        print(f'Upserting secret fact: {secret_fact}')
        # We use a unique ID to ensure we find THIS one
        mgr.upsert(doc_id=9999, text=secret_fact)
        
        print("Searching for 'Antonio Project secret code'...")
        results = mgr.search('Antonio Project secret code', limit=1)
        
        if results and results[0]['payload']['text'] == secret_fact:
            print('✅ SUCCESS: undeniable recall confirmed!')
            print(f"Result ID: {results[0]['id']}")
            print(f"Result Text: {results[0]['payload']['text']}")
            sys.exit(0)
        else:
            print('❌ FAILURE: Recall failed or data mismatch.')
            print(f'Results: {results}')
            sys.exit(1)

if __name__ == '__main__':
    verify()
