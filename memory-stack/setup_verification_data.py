import sys
from qdrant_client import QdrantClient
from qdrant_client.models import PointStruct, VectorParams, Distance, SparseVector, SparseVectorParams, SparseIndexParams

def setup_data():
    client = QdrantClient(url='http://localhost:6333')
    collection = 'verification_vault'
    
    if not client.collection_exists(collection):
        client.create_collection(
            collection_name=collection,
            vectors_config={'dense': VectorParams(size=1024, distance=Distance.COSINE)},
            sparse_vectors_config={
                'sparse': SparseVectorParams(index=SparseIndexParams(on_disk=False))
            },
        )
    
    fact = 'The secret code for the Antonio Project is: GOLDEN_CLAW_2026'
    # Using a deterministic 'unique' vector for this fact
    dense_vec = [0.1] * 1024
    dense_vec[0] = 0.9
    
    client.upsert(
        collection_name=collection,
        points=[
            PointStruct(
                id=9999,
                vector={
                    'dense': dense_vec,
                    'sparse': SparseVector(indices=[101], values=[0.9]),
                },
                payload={'text': fact, 'type': 'secret'},
            )
        ],
    )
    print(f'Data setup complete in {collection}')

if __name__ == '__main__':
    setup_data()
