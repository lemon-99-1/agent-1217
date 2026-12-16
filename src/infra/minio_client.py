import io
import socket
from pathlib import Path

from minio import Minio

from src.core.config import get_settings
from loguru import logger


# 获取配置
settings = get_settings()

# 创建 MinIO 客户端
_minio_client = Minio(
    settings.MINIO_ENDPOINT,
    access_key=settings.MINIO_ACCESS_KEY,
    secret_key=settings.MINIO_SECRET_KEY,
    secure=settings.MINIO_SECURE,
)

# 本地存储根目录：MinIO 不可用时（本地免 Docker 开发）文件落盘到该目录
_local_root = Path(settings.LOCAL_STORAGE_DIR) / settings.MINIO_BUCKET

# 当前存储后端：True=本地文件存储，False=MinIO，None=尚未检测
_use_local: bool | None = None


# 暴露 MinIO 客户端实例
def get_minio_client() -> Minio:
    """
    FastAPI Depends 注入用。
    直接返回模块级别的 MinIO 客户端实例，不需要每次创建新实例。
    """
    return _minio_client


def _minio_reachable() -> bool:
    """
    快速探测 MinIO 端口是否可连接，避免未部署 MinIO 时启动卡在重试上。
    """
    host, _, port = settings.MINIO_ENDPOINT.partition(":")
    if not port:
        port = "443" if settings.MINIO_SECURE else "80"
    try:
        with socket.create_connection((host, int(port)), timeout=1):
            return True
    except (OSError, ValueError):
        return False


# 保证桶的存在，如果不存在则创建； 再项目的启动周期中调用
def ensure_bucket_exists() -> bool:
    """
    确保桶的存在，如果不存在则创建。
    MinIO 不可用时自动降级为本地文件存储。
    :return: True 表示使用 MinIO，False 表示使用本地文件存储
    """
    global _use_local

    backend = (settings.STORAGE_BACKEND or "auto").strip().lower()
    if backend == "minio":
        use_minio = True
    elif backend == "local":
        use_minio = False
    else:
        use_minio = _minio_reachable()

    if use_minio:
        b = _minio_client.bucket_exists(settings.MINIO_BUCKET)
        logger.info(f"检查桶 {settings.MINIO_BUCKET} 是否存在：{b}")
        if not b:
            _minio_client.make_bucket(bucket_name=settings.MINIO_BUCKET)
        _use_local = False
        logger.info(f"MinIO 存储已就绪：{settings.MINIO_ENDPOINT} / {settings.MINIO_BUCKET}")
        return True

    _use_local = True
    _local_root.mkdir(parents=True, exist_ok=True)
    if backend == "local":
        logger.info(f"文件存储使用本地目录：{_local_root.resolve()}")
    else:
        logger.warning(
            f"未检测到 MinIO 服务（{settings.MINIO_ENDPOINT}），"
            f"文件存储已降级为本地目录：{_local_root.resolve()}"
        )
    return False


def _is_local() -> bool:
    """当前是否使用本地文件存储（未检测过则先检测一次）。"""
    if _use_local is None:
        ensure_bucket_exists()
    return bool(_use_local)


def _local_path(object_name: str) -> Path:
    """把对象名映射为本地路径，并防止路径穿越。"""
    root = _local_root.resolve()
    path = (root / object_name).resolve()
    if path != root and root not in path.parents:
        raise ValueError(f"非法的对象名：{object_name}")
    return path


# 上传文件到 MinIO 桶； 接受文件流和文件名作为参数
def upload_file(object_name: str, data: bytes,
                content_type: str = "application/octet-stream") -> str:
    """
    上传文件到 MinIO 桶。

    :param object_name: 文件名，用于在 MinIO 桶中唯一标识文件。
    :param data: 文件流数据。
    :param content_type: 文件内容类型，默认值为 "application/octet-stream"。
    :return: 文件名
    """
    if _is_local():
        path = _local_path(object_name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return object_name

    # ensure_bucket_exists()   项目启动时调用，确保桶的存在

    _minio_client.put_object(bucket_name=settings.MINIO_BUCKET,
                             object_name=object_name,
                             data=io.BytesIO(data),
                             content_type=content_type,
                             length=len(data))

    return object_name



def download_file(object_name: str) -> bytes:
    """
    从 MinIO 桶下载文件。

    :param object_name: 文件名，用于在 MinIO 桶中唯一标识文件。
    :return: None
    """
    if _is_local():
        path = _local_path(object_name)
        if not path.is_file():
            raise FileNotFoundError(f"文件不存在：{object_name}")
        return path.read_bytes()

    resp = _minio_client.get_object(bucket_name=settings.MINIO_BUCKET,
                             object_name=object_name)

    try:
        return resp.read()
    except Exception as e:
        logger.error(f"下载文件 {object_name} 失败：{e}")
        raise e
    finally:
        resp.close() # 关闭响应流
        resp.release_conn() # 释放连接


def delete_object(object_name: str) -> None:
    """
    删除 MinIO 桶中的文件。
    :param object_name: 文件名，用于在 MinIO 桶中唯一标识文件。
    :return: None
    """
    if _is_local():
        _local_path(object_name).unlink(missing_ok=True)
        logger.info(f"删除本地文件 {object_name} 成功")
        return

    _minio_client.remove_object(bucket_name=settings.MINIO_BUCKET,
                             object_name=object_name)
    logger.info(f"删除文件 {object_name} 成功")
